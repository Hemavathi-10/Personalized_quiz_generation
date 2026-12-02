
import sys
import whisper

if len(sys.argv) < 2:
    print("Error: Audio file path is missing", file=sys.stderr)
    sys.exit(1)

audio_path = sys.argv[1]

try:
    model = whisper.load_model("tiny")
    result = model.transcribe(audio_path)
    print(result["text"].strip())
except Exception as error:
    print(f"Transcription failed: {error}", file=sys.stderr)
    sys.exit(1)
