"""Auth URL patterns – /api/v1/auth/"""

from django.urls import path
from .views import LoginView, LogoutView, TokenRefreshView, CurrentUserView

urlpatterns = [
    path("login/", LoginView.as_view(), name="auth-login"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("token/refresh/", TokenRefreshView.as_view(), name="auth-token-refresh"),
    path("me/", CurrentUserView.as_view(), name="auth-me"),
]
