"""Re-export permissions from common for backward compatibility."""
from apps.common.permissions import (  # noqa: F401
    IsAdmin,
    IsAuditor,
    IsTechnician,
    IsTechnicianOrAdmin,
    IsAuditorOrAdmin,
    IsAuthenticatedUser,
)
