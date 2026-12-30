from django.urls import path
from . import admin_api
from . import views, api, auth_api, park_api, ai_api, validation_api

urlpatterns = [
    path('', views.dashboard, name='dashboard'),
    path('taman/<int:pk>/', views.profil_taman, name='profil_taman'),
    path('taman/<int:pk>/delete/', views.delete_taman, name='delete_taman'),
    path('export/csv/', views.export_csv, name='export_csv'),
    
    # API Endpoints
    path('api/taman/', api.api_list_taman, name='api_list_taman'),
    path('api/taman/create/', api.api_create_taman, name='api_create_taman'),
    path('api/taman/<int:pk>/', api.api_get_taman, name='api_get_taman'),
    path('api/taman/<int:pk>/update/', api.api_update_taman, name='api_update_taman'),
    path('api/taman/<int:pk>/delete/', api.api_delete_taman, name='api_delete_taman'),
    
    # Image Endpoints
    path('api/taman/<int:pk>/upload-image/', api.api_upload_image, name='api_upload_image'),
    path('api/taman/<int:pk>/image/<int:image_id>/delete/', api.api_delete_image, name='api_delete_image'),
    path('api/taman/<int:pk>/image/<int:image_id>/set-main-cover/', api.api_set_main_cover, name='api_set_main_cover'),

    # AI assistants (public park information + authenticated import assistant)
    path('api/ai/public-chat/', ai_api.api_public_chat, name='api_public_chat'),
    path('api/ai/admin-chat/', ai_api.api_admin_chat, name='api_admin_chat'),
    path('api/ai/admin-generate/', ai_api.api_admin_generate, name='api_admin_generate'),

    # AD2 Validation & Merge Engine
    path('api/import/validate/', validation_api.api_validate_import, name='api_validate_import'),

    # Authentication
    path('api/auth/login/', auth_api.api_login, name='api_login'),
    path('api/auth/register/', auth_api.api_register, name='api_register'),
    path('api/auth/me/', auth_api.api_me, name='api_me'),
    path('api/auth/change-password/', auth_api.api_change_password, name='api_change_password'),

    # Facility quantity and condition (PARK-02)
    path('api/taman/<int:pk>/facilities/', park_api.api_park_facilities, name='api_park_facilities'),
    path('api/taman/<int:pk>/facilities/<int:record_id>/', park_api.api_park_facility_item, name='api_park_facility_item'),
    path('api/facilities/aggregate/', park_api.api_facility_aggregate, name='api_facility_aggregate'),

    # Profile completeness (PARK-01)
    path('api/taman/<int:pk>/quality/', park_api.api_park_quality, name='api_park_quality'),

    # Map explorer and boundaries (PARK-03, PARK-04)
    path('api/map/parks/', park_api.api_map_parks, name='api_map_parks'),
    path('api/map/filters/', park_api.api_map_filters, name='api_map_filters'),
    path('api/boundary/validate/', park_api.api_validate_boundary, name='api_validate_boundary'),
    path('api/taman/<int:pk>/boundary/', park_api.api_park_boundary, name='api_park_boundary'),

    # Official documents (UC035)
    path('api/taman/<int:pk>/documents/', park_api.api_park_documents, name='api_park_documents'),
    path('api/taman/<int:pk>/documents/<int:document_id>/delete/', park_api.api_delete_document, name='api_delete_document'),
    path('api/taman/<int:pk>/documents/<int:document_id>/download/', park_api.api_download_document, name='api_download_document'),

# Master Data (Daerah)
    path('api/master/daerah/', admin_api.daerah_list, name='daerah_list'),
    path('api/master/daerah/create/', admin_api.daerah_list, name='daerah_create'),
    path('api/master/daerah/<int:pk>/update/', admin_api.daerah_update, name='daerah_update'),
    path('api/master/daerah/<int:pk>/delete/', admin_api.daerah_delete, name='daerah_delete'),

    # Master Data (Status Tanah)
    path('api/master/status-tanah/', admin_api.status_tanah_list, name='status_tanah_list'),
    path('api/master/status-tanah/create/', admin_api.status_tanah_list, name='status_tanah_create'),
    path('api/master/status-tanah/<int:pk>/update/', admin_api.status_tanah_update, name='status_tanah_update'),
    path('api/master/status-tanah/<int:pk>/delete/', admin_api.status_tanah_delete, name='status_tanah_delete'),
    path('api/master/status-tanah/<int:pk>/deactivate/', admin_api.status_tanah_deactivate, name='status_tanah_deactivate'),

    # Master Data (Facility)
    path('api/master/facility/', admin_api.facility_list, name='facility_list'),
    path('api/master/facility/create/', admin_api.facility_list, name='facility_create'),
    path('api/master/facility/<int:pk>/update/', admin_api.facility_update, name='facility_update'),
    path('api/master/facility/<int:pk>/delete/', admin_api.facility_delete, name='facility_delete'),
    path('api/master/facility/<int:pk>/deactivate/', admin_api.facility_deactivate, name='facility_deactivate'),

    # User Account Management (For System Admin)
    path('api/admin/users/', admin_api.user_list, name='admin_user_list'),
    path('api/admin/users/<int:pk>/approve/', admin_api.user_approve, name='admin_user_approve'),
    path('api/admin/users/<int:pk>/reject/', admin_api.user_reject, name='admin_user_reject'),
    path('api/admin/users/<int:pk>/assign/', admin_api.user_assign_role, name='admin_user_assign'),
    path('api/admin/users/<int:pk>/<str:action>/', admin_api.user_toggle_status, name='admin_user_toggle'),

    # Audit Logs (For System Admin)
    path('api/admin/audit-logs/', admin_api.audit_log_list, name='audit_log_list'),

# =====================================================================
# VIS-01 + VIS-03 — ADD TO django_backend/taman/urls.py
# Insert RIGHT BEFORE the last line "]" (after the audit-logs route).
# =====================================================================

    # Visualization and Analytics subsystem (VIS-01, VIS-03)
    path('api/dashboard-layout/', api.api_dashboard_layout, name='api_dashboard_layout'),
    path('api/dashboard-layout/save/', api.api_dashboard_layout_save, name='api_dashboard_layout_save'),
    path('api/filter-presets/', api.api_filter_presets, name='api_filter_presets'),
    path('api/filter-presets/<int:pk>/delete/', api.api_filter_preset_delete, name='api_filter_preset_delete'),

]
