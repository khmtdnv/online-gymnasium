"""Analytics retains valid filters across errors without a database or Gateway."""

from types import SimpleNamespace
from unittest.mock import patch

import httpx
import pytest
from django.core.exceptions import PermissionDenied
from django.test import RequestFactory

from backoffice_admin.analytics_views import ClassInfo, analytics_view


def request_for(params):
    request = RequestFactory().get("/analytics/", params)
    request.user = SimpleNamespace(is_superuser=True)
    return request


def render_page(params, *, report=None, failure=None):
    with (
        patch(
            "backoffice_admin.analytics_views.admin.site.each_context", return_value={}
        ),
        patch(
            "backoffice_admin.analytics_views.read_analytics",
            return_value=report,
            side_effect=failure,
        ) as read,
    ):
        response = analytics_view(request_for(params))
    return response.content.decode(), read


def test_invalid_dates_preserve_class_and_offset():
    content, read = render_page(
        {
            "date_from": "2026-10-22",
            "date_to": "2026-10-01",
            "class_id": "7",
            "class_offset": "100",
        }
    )
    read.assert_not_called()
    assert 'name="class_offset" value="100"' in content
    assert 'value="7" selected' in content
    assert "Выберите период не более года." in content


def test_gateway_failure_preserves_class_and_offset():
    content, read = render_page(
        {
            "date_from": "2026-10-01",
            "date_to": "2026-10-22",
            "class_id": "7",
            "class_offset": "100",
        },
        failure=httpx.ConnectError("private"),
    )
    read.assert_called_once()
    assert 'name="class_offset" value="100"' in content
    assert 'value="7" selected' in content
    assert "Не удалось загрузить аналитику" in content
    assert "private" not in content


def test_retry_after_gateway_failure_keeps_requested_class():
    params = {
        "date_from": "2026-10-01",
        "date_to": "2026-10-22",
        "class_id": "7",
        "class_offset": "100",
    }
    failed, _ = render_page(params, failure=httpx.ConnectError("private"))
    assert 'value="7" selected' in failed
    assert 'name="class_offset" value="100"' in failed
    report = {
        "classes": [ClassInfo(id=7, name="7А", study_year=2026)],
        "selected_class": 7,
        "progress": [],
        "events": [],
        "previous_class_offset": None,
        "next_class_offset": None,
        "previous_offset": None,
        "next_offset": None,
    }
    recovered, read = render_page(params, report=report)
    assert read.call_args.args[0]["class_id"] == 7
    assert read.call_args.args[0]["class_offset"] == 100
    assert 'value="7" selected' in recovered


def test_successful_report_selects_class_from_list():
    report = {
        "classes": [ClassInfo(id=7, name="7А", study_year=2026)],
        "selected_class": 7,
        "progress": [],
        "events": [],
        "previous_class_offset": None,
        "next_class_offset": None,
        "previous_offset": None,
        "next_offset": None,
    }
    content, _ = render_page(
        {
            "date_from": "2026-10-01",
            "date_to": "2026-10-22",
            "class_id": "7",
            "class_offset": "100",
        },
        report=report,
    )
    assert 'name="class_offset" value="100"' in content
    assert 'value="7" selected' in content
    assert "7А" in content
    assert "нет в текущем списке" not in content


def test_selected_class_outside_current_page_is_retained():
    report = {
        "classes": [ClassInfo(id=8, name="8А", study_year=2026)],
        "selected_class": 7,
        "progress": [],
        "events": [],
        "previous_class_offset": None,
        "next_class_offset": None,
        "previous_offset": None,
        "next_offset": None,
    }
    content, _ = render_page(
        {
            "date_from": "2026-10-01",
            "date_to": "2026-10-22",
            "class_id": "7",
            "class_offset": "100",
        },
        report=report,
    )
    assert 'value="7" selected' in content
    assert "нет в текущем списке" in content
    assert "8А" in content


def test_invalid_class_identifier_is_not_preserved_as_markup():
    content, read = render_page(
        {
            "date_from": "2026-10-01",
            "date_to": "2026-10-22",
            "class_id": "<script>",
            "class_offset": "100",
        }
    )
    read.assert_not_called()
    assert "<script>" not in content
    assert 'name="class_offset" value="100"' in content


def test_non_superuser_cannot_load_analytics():
    request = request_for({})
    request.user.is_superuser = False
    with patch("backoffice_admin.analytics_views.read_analytics") as read:
        with pytest.raises(PermissionDenied):
            analytics_view(request)
        read.assert_not_called()
