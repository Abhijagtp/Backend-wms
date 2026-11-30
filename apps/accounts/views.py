"""
Account views – Auth and User management.
"""

from rest_framework import status
from rest_framework.views import APIView
from rest_framework.generics import (
    ListCreateAPIView,
    RetrieveUpdateAPIView,
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from drf_spectacular.utils import extend_schema

from apps.common.permissions import IsAdmin, IsAuthenticatedUser
from apps.common.utils import success_response, error_response
from .models import CustomUser
from .serializers import (
    LoginSerializer,
    UserSerializer,
    UserCreateSerializer,
    UserUpdateSerializer,
    PasswordResetSerializer,
    CurrentUserSerializer,
    LogoutSerializer,
)
from .services import get_tokens_for_user


# ── Auth views ──────────────────────────────────────────────────────────────


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["Auth"], request=LoginSerializer)
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response(
                "Invalid credentials.",
                errors=serializer.errors,
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        user = serializer.validated_data["user"]
        tokens = get_tokens_for_user(user)
        return success_response(
            data={
                "access": tokens["access"],
                "refresh": tokens["refresh"],
                "user": CurrentUserSerializer(user).data,
            },
            message="Login successful.",
        )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Auth"], request=LogoutSerializer)
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response(
                "Refresh token is required.",
                errors=serializer.errors,
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = RefreshToken(serializer.validated_data["refresh"])
            token.blacklist()
        except TokenError:
            return error_response(
                "Invalid or expired refresh token.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        return success_response(message="Logout successful.")


class TokenRefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(tags=["Auth"])
    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return error_response(
                "Refresh token is required.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = RefreshToken(refresh_token)
            data = {
                "access": str(token.access_token),
                "refresh": str(token),
            }
            return success_response(data=data, message="Token refreshed.")
        except TokenError:
            return error_response(
                "Invalid or expired refresh token.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Auth"], responses=CurrentUserSerializer)
    def get(self, request):
        return success_response(
            data=CurrentUserSerializer(request.user).data,
            message="Current user retrieved.",
        )


# ── User management views (Admin only) ─────────────────────────────────────


class UserListCreateView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(tags=["Users"], responses=UserSerializer(many=True))
    def get(self, request):
        users = CustomUser.objects.all().order_by("-date_joined")
        serializer = UserSerializer(users, many=True)
        return success_response(data=serializer.data)

    @extend_schema(tags=["Users"], request=UserCreateSerializer, responses=UserSerializer)
    def post(self, request):
        serializer = UserCreateSerializer(
            data=request.data, context={"request": request}
        )
        if not serializer.is_valid():
            return error_response(
                "Validation error.",
                errors=serializer.errors,
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        user = serializer.save()
        return success_response(
            data=UserSerializer(user).data,
            message="User created successfully.",
            status_code=status.HTTP_201_CREATED,
        )


class UserDetailView(APIView):
    permission_classes = [IsAdmin]

    def _get_user(self, pk):
        try:
            return CustomUser.objects.get(pk=pk)
        except CustomUser.DoesNotExist:
            return None

    @extend_schema(tags=["Users"], responses=UserSerializer)
    def get(self, request, pk):
        user = self._get_user(pk)
        if not user:
            return error_response("User not found.", status_code=status.HTTP_404_NOT_FOUND)
        return success_response(data=UserSerializer(user).data)

    @extend_schema(tags=["Users"], request=UserUpdateSerializer, responses=UserSerializer)
    def patch(self, request, pk):
        user = self._get_user(pk)
        if not user:
            return error_response("User not found.", status_code=status.HTTP_404_NOT_FOUND)
        serializer = UserUpdateSerializer(
            user, data=request.data, partial=True, context={"request": request}
        )
        if not serializer.is_valid():
            return error_response(
                "Validation error.",
                errors=serializer.errors,
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        serializer.save()
        return success_response(
            data=UserSerializer(user).data,
            message="User updated successfully.",
        )


class UserResetPasswordView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(tags=["Users"], request=PasswordResetSerializer)
    def post(self, request, pk):
        try:
            user = CustomUser.objects.get(pk=pk)
        except CustomUser.DoesNotExist:
            return error_response("User not found.", status_code=status.HTTP_404_NOT_FOUND)
        serializer = PasswordResetSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response(
                "Validation error.",
                errors=serializer.errors,
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(serializer.validated_data["new_password"])
        user.save()
        return success_response(message="Password reset successfully.")


class UserDeactivateView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(tags=["Users"])
    def post(self, request, pk):
        try:
            user = CustomUser.objects.get(pk=pk)
        except CustomUser.DoesNotExist:
            return error_response("User not found.", status_code=status.HTTP_404_NOT_FOUND)

        # Protect last active admin
        if user.role == "admin" and user.is_active:
            active_admins = CustomUser.objects.filter(
                role="admin", is_active=True
            ).count()
            if active_admins <= 1:
                return error_response(
                    "Cannot deactivate the last active administrator.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                )

        user.is_active = False
        user.save()
        return success_response(
            data=UserSerializer(user).data,
            message="User deactivated successfully.",
        )


class UserActivateView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(tags=["Users"])
    def post(self, request, pk):
        try:
            user = CustomUser.objects.get(pk=pk)
        except CustomUser.DoesNotExist:
            return error_response("User not found.", status_code=status.HTTP_404_NOT_FOUND)
        user.is_active = True
        user.save()
        return success_response(
            data=UserSerializer(user).data,
            message="User activated successfully.",
        )
