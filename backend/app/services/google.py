"""Verify a Google Identity Services ID token. Behind a small interface so tests can use a fake."""
import asyncio
from dataclasses import dataclass
from typing import Protocol

from google.auth.transport import requests as g_requests
from google.oauth2 import id_token as g_id_token

from app.config import get_settings


@dataclass
class GoogleIdentity:
    sub: str
    email: str
    name: str
    picture: str = ""


class InvalidToken(Exception):
    pass


class VerifierUnavailable(Exception):
    pass


class GoogleVerifier(Protocol):
    async def verify(self, token: str) -> GoogleIdentity: ...


class RealGoogleVerifier:
    def __init__(self, client_id: str):
        self.client_id = client_id

    def _verify_sync(self, token: str) -> dict:
        # checks signature (Google's public keys), expiry, issuer and that the audience is OUR client ID
        return g_id_token.verify_oauth2_token(token, g_requests.Request(), self.client_id)

    async def verify(self, token: str) -> GoogleIdentity:
        if not self.client_id:
            raise VerifierUnavailable("GOOGLE_CLIENT_ID is not set")
        try:
            claims = await asyncio.to_thread(self._verify_sync, token)
        except ValueError as e:                            # bad signature, wrong audience, expired, malformed
            raise InvalidToken(str(e)) from e
        except Exception as e:                             # could not fetch Google's keys, etc.
            raise VerifierUnavailable(str(e)) from e
        if not claims.get("sub") or not claims.get("email") or claims.get("email_verified") is not True:
            raise InvalidToken("email not verified")
        return GoogleIdentity(sub=claims["sub"], email=claims["email"],
                              name=claims.get("name") or claims["email"].split("@")[0],
                              picture=claims.get("picture") or "")


def get_google_verifier() -> GoogleVerifier:
    return RealGoogleVerifier(get_settings().google_client_id)
