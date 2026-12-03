import base64
import logging
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from prompts import (
    COMPILE_SYSTEM_PROMPT,
    COMPILE_USER_PROMPT,
    TWEAK_SYSTEM_PROMPT,
    SandboxResponse,
)

logger = logging.getLogger("chalk2lab")

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen"
GEMINI_FALLBACK_MODELS = [
    m.strip()
    for m in os.getenv(
        "GEMINI_FALLBACK_MODELS", "gemini-3.5-flash-lite,gemini-3.1-flash-lite"
    ).split(",")
    if m.strip()
]
GEMINI_PROJECT_NUMBER = os.getenv("GEMINI_PROJECT_NUMBER", "").strip()
FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGIN", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}
MAX_IMAGE_BYTES = 15 * 1024 * 1024  # 15 MB

app = FastAPI(title="Chalk2Lab API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Gemini-Model"],
)


class TweakRequest(BaseModel):
    current_html: str = Field(..., min_length=20)
    tweak_request: str = Field(..., min_length=2, max_length=2000)


def get_gemini_client() -> genai.Client:
    if not GEMINI_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is not configured in backend/.env.",
        )
    return genai.Client(
        api_key=GEMINI_API_KEY,
        http_options=types.HttpOptions(
            timeout=35000,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


def candidate_models() -> list[str]:
    ordered = [GEMINI_MODEL, *GEMINI_FALLBACK_MODELS]
    deduped: list[str] = []
    for model in ordered:
        if model and model not in deduped:
            deduped.append(model)
    return deduped


def create_structured_interaction(
    client: genai.Client,
    *,
    system_instruction: str,
    input_payload,
) -> tuple[SandboxResponse, str]:
    last_exc: Exception | None = None
    for model_name in candidate_models():
        try:
            interaction = client.interactions.create(
                model=model_name,
                system_instruction=system_instruction,
                input=input_payload,
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": SandboxResponse.model_json_schema(),
                },
            )
            return parse_interaction_response(interaction), model_name
        except HTTPException:
            raise
        except Exception as exc:
            last_exc = exc
            logger.warning("Model %s failed (%s), trying fallback if available.", model_name, exc)
            continue

    raise HTTPException(
        status_code=502,
        detail=f"Gemini API error across candidate models: {last_exc}",
    )


def _fix_doubled_tag_quotes(match: re.Match[str]) -> str:
    tag = match.group(0)
    return re.sub(
        r'(\b[a-zA-Z_:][-a-zA-Z0-9_:.]*\s*=\s*)""([^"]*)""',
        r'\1"\2"',
        tag,
    )


def sanitize_html(raw_html: str) -> str:
    cleaned = raw_html.strip()
    # Strip accidental markdown code fences if any appear
    cleaned = re.sub(r"^```(?:html)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    cleaned = cleaned.strip()

    # Repair doubled quotes in HTML tag attributes (e.g., id=""foo"" -> id="foo")
    cleaned = re.sub(r"<[a-zA-Z][^>]*>", _fix_doubled_tag_quotes, cleaned)

    # Strip external script src or external link stylesheet tags for strict offline safety
    cleaned = re.sub(
        r'<script\b[^>]*\bsrc=["\']https?://[^"\']+["\'][^>]*>\s*</script>',
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(
        r'<link\b[^>]*\bhref=["\']https?://[^"\']+["\'][^>]*>',
        "",
        cleaned,
        flags=re.IGNORECASE,
    )

    if not cleaned.lower().startswith("<!doctype html"):
        cleaned = "<!DOCTYPE html>\n" + cleaned

    bulletin_override = (
        '<style data-chalk2lab-theme="bulletin">'
        "*, *::before, *::after { border-radius: 0 !important; }"
        "html, body { background-color: #fffdf5; color: #000000; "
        "font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif; }"
        "</style>"
    )
    if "</head>" in cleaned.lower():
        cleaned = re.sub(
            r"</head>",
            lambda _: f"{bulletin_override}</head>",
            cleaned,
            count=1,
            flags=re.IGNORECASE,
        )
    else:
        cleaned = f"{bulletin_override}\n{cleaned}"
    return cleaned


def parse_interaction_response(interaction) -> SandboxResponse:
    output_text = getattr(interaction, "output_text", None)
    if not output_text:
        raise HTTPException(
            status_code=502,
            detail="Gemini returned an empty response. Please try another photo or retry.",
        )
    try:
        parsed = SandboxResponse.model_validate_json(output_text)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to parse structured sandbox output: {exc}",
        ) from exc

    parsed.html_code = sanitize_html(parsed.html_code)
    return parsed


def find_js_syntax_error(html_code: str) -> str | None:
    node_bin = shutil.which("node")
    if not node_bin:
        return None
    scripts = re.findall(r"<script\b[^>]*>(.*?)</script>", html_code, flags=re.IGNORECASE | re.DOTALL)
    if not scripts:
        return None
    combined_js = "\n;\n".join(scripts)
    try:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=True) as tmp:
            tmp.write(combined_js)
            tmp.flush()
            proc = subprocess.run(
                [node_bin, "--check", tmp.name],
                capture_output=True,
                text=True,
                timeout=3,
            )
            if proc.returncode != 0:
                return (proc.stderr or proc.stdout or "JavaScript syntax error").strip()[:500]
    except Exception:
        return None
    return None


def repair_if_js_syntax_error(
    client: genai.Client,
    parsed: SandboxResponse,
    model_used: str,
) -> tuple[SandboxResponse, str]:
    js_error = find_js_syntax_error(parsed.html_code)
    if not js_error:
        return parsed, model_used

    logger.warning("Detected JS syntax error in generated HTML, running 1-shot repair: %s", js_error)
    repair_prompt = (
        f"USER TWEAK REQUEST:\nFix the JavaScript SyntaxError below without changing or removing any features:\n"
        f"{js_error}\n\nCURRENT SELF-CONTAINED HTML:\n{parsed.html_code}"
    )
    try:
        repaired, repair_model = create_structured_interaction(
            client,
            system_instruction=TWEAK_SYSTEM_PROMPT,
            input_payload=repair_prompt,
        )
        return repaired, repair_model
    except Exception:
        return parsed, model_used


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "model": GEMINI_MODEL,
        "fallback_models": GEMINI_FALLBACK_MODELS,
        "project_number": GEMINI_PROJECT_NUMBER,
        "api_key_configured": bool(GEMINI_API_KEY),
    }


@app.post("/api/compile", response_model=SandboxResponse)
async def compile_whiteboard(response: Response, image: UploadFile = File(...)):
    content_type = (image.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid JPEG, PNG, or WebP whiteboard image.",
        )

    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Image exceeds the 15 MB limit. Please upload a smaller image.",
        )

    normalized_mime = "image/jpeg" if content_type == "image/jpg" else content_type
    encoded_image = base64.b64encode(image_bytes).decode("utf-8")

    client = get_gemini_client()
    parsed, model_used = create_structured_interaction(
        client,
        system_instruction=COMPILE_SYSTEM_PROMPT,
        input_payload=[
            {"type": "text", "text": COMPILE_USER_PROMPT},
            {
                "type": "image",
                "data": encoded_image,
                "mime_type": normalized_mime,
            },
        ],
    )
    parsed, model_used = repair_if_js_syntax_error(client, parsed, model_used)
    response.headers["X-Gemini-Model"] = model_used
    return parsed


@app.post("/api/transcribe")
async def transcribe_audio(audio: UploadFile = File(...)):
    raw_mime = (audio.content_type or "audio/webm").split(";")[0].strip().lower()
    mime_map = {
        "audio/x-wav": "audio/wav",
        "audio/wave": "audio/wav",
        "audio/mpeg": "audio/mp3",
    }
    normalized_mime = mime_map.get(raw_mime, raw_mime)
    if not normalized_mime.startswith("audio/") and normalized_mime != "video/webm":
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format for transcription.",
        )
    if normalized_mime == "video/webm":
        normalized_mime = "audio/webm"

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Recorded audio is empty.")

    encoded_audio = base64.b64encode(audio_bytes).decode("utf-8")
    client = get_gemini_client()
    transcribe_models = [
        "gemini-3.5-transcribe",
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
    ]
    last_exc: Exception | None = None
    for model_name in transcribe_models:
        try:
            interaction = client.interactions.create(
                model=model_name,
                input=[
                    {
                        "type": "text",
                        "text": "Transcribe the spoken user instruction verbatim. Return only the plain transcript text with no quotes or extra commentary.",
                    },
                    {
                        "type": "audio",
                        "data": encoded_audio,
                        "mime_type": normalized_mime,
                    },
                ],
            )
            transcript = (getattr(interaction, "output_text", None) or "").strip()
            if transcript:
                return {"transcript": transcript, "model": model_name}
        except Exception as exc:
            last_exc = exc
            logger.warning("Transcribe model %s failed (%s)", model_name, exc)
            continue

    raise HTTPException(
        status_code=502,
        detail=f"Audio transcription failed: {last_exc}",
    )


@app.post("/api/tweak", response_model=SandboxResponse)
async def tweak_sandbox(response: Response, payload: TweakRequest):
    tweak_text = payload.tweak_request.strip()
    if not tweak_text:
        raise HTTPException(
            status_code=400, detail="Please enter or speak a tweak instruction."
        )

    client = get_gemini_client()
    prompt = (
        f"USER TWEAK REQUEST:\n{tweak_text}\n\n"
        f"CURRENT SELF-CONTAINED HTML:\n{payload.current_html}"
    )

    parsed, model_used = create_structured_interaction(
        client,
        system_instruction=TWEAK_SYSTEM_PROMPT,
        input_payload=prompt,
    )
    parsed, model_used = repair_if_js_syntax_error(client, parsed, model_used)
    response.headers["X-Gemini-Model"] = model_used
    return parsed


@app.post("/api/transcribe")
async def transcribe_audio(audio: UploadFile = File(...)):
    raw_mime = (audio.content_type or "audio/webm").split(";")[0].strip().lower()
    mime_map = {
        "audio/x-wav": "audio/wav",
        "audio/wave": "audio/wav",
        "audio/mpeg": "audio/mp3",
    }
    normalized_mime = mime_map.get(raw_mime, raw_mime)
    if not normalized_mime.startswith("audio/") and normalized_mime != "video/webm":
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format for transcription.",
        )
    if normalized_mime == "video/webm":
        normalized_mime = "audio/webm"

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Recorded audio is empty.")

    encoded_audio = base64.b64encode(audio_bytes).decode("utf-8")
    client = get_gemini_client()
    transcribe_models = [
        "gemini-3.5-transcribe",
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
    ]
    last_exc: Exception | None = None
    for model_name in transcribe_models:
        try:
            interaction = client.interactions.create(
                model=model_name,
                input=[
                    {
                        "type": "text",
                        "text": "Transcribe the spoken user instruction verbatim. Return only the plain transcript text with no quotes or extra commentary.",
                    },
                    {
                        "type": "audio",
                        "data": encoded_audio,
                        "mime_type": normalized_mime,
                    },
                ],
            )
            transcript = (getattr(interaction, "output_text", None) or "").strip()
            if transcript:
                return {"transcript": transcript, "model": model_name}
        except Exception as exc:
            last_exc = exc
            logger.warning("Transcribe model %s failed (%s)", model_name, exc)
            continue

    raise HTTPException(
        status_code=502,
        detail=f"Audio transcription failed: {last_exc}",
    )
