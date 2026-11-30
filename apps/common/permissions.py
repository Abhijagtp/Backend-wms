"""
Reusable DRF permission classes for role-based access control.
"""

from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    """Allow access only to users with the ADMIN role."""

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) == "admin"
        )


class IsAuditor(BasePermission):
    """Allow access only to users with the AUDITOR role."""

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) == "auditor"
        )


class IsTechnician(BasePermission):
    """Allow access only to users with the TECHNICIAN role."""

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) == "technician"
        )


class IsTechnicianOrAdmin(BasePermission):
    """Allow access to ADMIN or TECHNICIAN roles."""

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) in ("admin", "technician")
        )


class IsAuditorOrAdmin(BasePermission):
    """Allow access to ADMIN or AUDITOR roles."""

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) in ("admin", "auditor")
        )


class IsAuthenticatedUser(BasePermission):
    """Allow access to any authenticated user regardless of role."""

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated
