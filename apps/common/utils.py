"""
Shared utilities.
"""

from rest_framework.response import Response


def success_response(data=None, message="Success", status_code=200):
    """Return a uniform success envelope."""
    body = {"success": True, "message": message}
    if data is not None:
        body["data"] = data
    return Response(body, status=status_code)


def error_response(message="An error occurred.", errors=None, status_code=400):
    """Return a uniform error envelope."""
    body = {"success": False, "message": message}
    if errors:
        body["errors"] = errors
    return Response(body, status=status_code)
