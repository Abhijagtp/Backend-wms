"""
Shuttle views – read-only.
"""

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from drf_spectacular.utils import extend_schema

from apps.common.utils import success_response, error_response
from .models import Shuttle
from .serializers import ShuttleSerializer


class ShuttleListView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Shuttle"])
    def get(self, request):
        shuttle = Shuttle.objects.first()
        if not shuttle:
            return error_response(
                "No shuttle configured.", status_code=404
            )
        return success_response(data=ShuttleSerializer(shuttle).data)


class ShuttleStatusView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(tags=["Shuttle"])
    def get(self, request):
        shuttle = Shuttle.objects.first()
        if not shuttle:
            return error_response(
                "No shuttle configured.", status_code=404
            )
        return success_response(data=ShuttleSerializer(shuttle).data)
