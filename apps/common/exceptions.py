"""
Custom exception handler for consistent API error responses.
"""

from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status


def custom_exception_handler(exc, context):
    """
    Wraps DRF's default exception handler to return a uniform envelope:
    {
        "success": false,
        "message": "<human-readable message>",
        "errors": { ... }   // optional field-level errors
    }
    Never exposes internal stack traces or SQL errors.
    """
    response = exception_handler(exc, context)

    if response is not None:
        # Build uniform body
        errors = response.data
        if isinstance(errors, list):
            message = errors[0] if errors else "An error occurred."
            errors = None
        elif isinstance(errors, dict):
            detail = errors.pop("detail", None)
            message = str(detail) if detail else "Validation error."
            if not errors:
                errors = None
        else:
            message = str(errors)
            errors = None

        response.data = {
            "success": False,
            "message": message,
        }
        if errors:
            response.data["errors"] = errors
        return response

    # Unhandled exception → generic 500 (never leak internals)
    return Response(
        {"success": False, "message": "An unexpected error occurred."},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
