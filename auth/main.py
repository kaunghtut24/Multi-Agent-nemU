from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import jwt
import datetime
from typing import Optional

app = FastAPI()

# Secret should be same as frontend JWT_SECRET
SECRET = "supersecret"

class LoginRequest(BaseModel):
    username: str

@app.post("/login")
def login(data: LoginRequest):
    """Issue JWT token for user"""
    if not data.username or len(data.username) < 1:
        raise HTTPException(status_code=400, detail="Invalid username")
    
    payload = {
        "sub": data.username,
        "exp": datetime.datetime.utcnow() + datetime.timedelta(days=7),
        "iat": datetime.datetime.utcnow()
    }
    token = jwt.encode(payload, SECRET, algorithm="HS256")
    return {
        "token": token,
        "username": data.username,
        "expires_in": 7 * 24 * 3600
    }

@app.post("/verify")
def verify(data: dict):
    """Verify JWT token"""
    try:
        token = data.get("token")
        if not token:
            raise HTTPException(status_code=400, detail="No token provided")
        
        payload = jwt.decode(token, SECRET, algorithms=["HS256"])
        return {"valid": True, "username": payload.get("sub")}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

@app.get("/health")
def health():
    """Health check endpoint"""
    return {"status": "ok"}
