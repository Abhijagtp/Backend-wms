"""User management URL patterns – /api/v1/users/"""

from django.urls import path
from .views import (
    UserListCreateView,
    UserDetailView,
    UserResetPasswordView,
    UserDeactivateView,
    UserActivateView,
)

urlpatterns = [
    path("", UserListCreateView.as_view(), name="user-list-create"),
    path("<int:pk>/", UserDetailView.as_view(), name="user-detail"),
    path(
        "<int:pk>/reset-password/",
        UserResetPasswordView.as_view(),
        name="user-reset-password",
    ),
    path(
        "<int:pk>/deactivate/",
        UserDeactivateView.as_view(),
        name="user-deactivate",
    ),
    path(
        "<int:pk>/activate/",
        UserActivateView.as_view(),
        name="user-activate",
    ),
]
