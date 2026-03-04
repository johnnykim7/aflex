from fastapi import FastAPI

app = FastAPI(title="AFLIX Demo API", version="0.1.0")


@app.get("/health")
def health():
    return {"status": "ok"}
