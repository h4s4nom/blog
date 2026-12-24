-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "ArticleStatus" AS ENUM (
    'DRAFT',
    'IN_REVIEW',
    'APPROVED',
    'SCHEDULED',
    'PUBLISHED',
    'ARCHIVED'
);

-- CreateEnum
CREATE TYPE "ArticleAuthorRole" AS ENUM ('PRIMARY', 'CONTRIBUTOR');

-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "MediaResourceType" AS ENUM ('IMAGE', 'VIDEO', 'RAW');

-- CreateEnum
CREATE TYPE "AffiliateLinkStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AffiliateClickDevice" AS ENUM ('DESKTOP', 'MOBILE', 'TABLET', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "PageStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PageSectionType" AS ENUM (
    'HERO',
    'FEATURED_ARTICLES',
    'LATEST_ARTICLES',
    'CATEGORY_SHOWCASE',
    'TRENDING_ARTICLES',
    'CONTENT_BANNER',
    'AUTHOR_HIGHLIGHTS',
    'AFFILIATE_RECOMMENDATIONS',
    'CUSTOM_CONTENT'
);

-- CreateEnum
CREATE TYPE "DesignConfigStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "MenuLocation" AS ENUM ('HEADER', 'FOOTER', 'CUSTOM');

-- CreateEnum
CREATE TYPE "RedirectType" AS ENUM ('PERMANENT', 'TEMPORARY');

-- CreateEnum
CREATE TYPE "AnalyticsEventType" AS ENUM ('PAGE_VIEW', 'ARTICLE_VIEW', 'SEARCH');

-- CreateEnum
CREATE TYPE "AnalyticsDeviceCategory" AS ENUM ('DESKTOP', 'MOBILE', 'TABLET', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM (
    'ARTICLE_REVIEW_REQUESTED',
    'ARTICLE_APPROVED',
    'ARTICLE_REJECTED',
    'ARTICLE_PUBLISHED',
    'SCHEDULED_PUBLISH_FAILED',
    'SYSTEM_ALERT',
    'SECURITY_ALERT'
);

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM (
    'CREATE',
    'UPDATE',
    'DELETE',
    'PUBLISH',
    'UNPUBLISH',
    'ARCHIVE',
    'RESTORE',
    'LOGIN',
    'LOGOUT',
    'ROLE_CHANGE',
    'PERMISSION_CHANGE',
    'SETTINGS_CHANGE'
);

-- CreateTable
CREATE TABLE
    "users" (
        "id" UUID NOT NULL,
        "name" VARCHAR(120) NOT NULL,
        "email" VARCHAR(255) NOT NULL,
        "passwordHash" VARCHAR(255) NOT NULL,
        "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
        "emailVerifiedAt" TIMESTAMPTZ (6),
        "lastLoginAt" TIMESTAMPTZ (6),
        "seoTitle" VARCHAR(255),
        "seoDescription" VARCHAR(320),
        "canonicalUrl" VARCHAR(2048),
        "noIndex" BOOLEAN NOT NULL DEFAULT false,
        "noFollow" BOOLEAN NOT NULL DEFAULT false,
        "ogImageUrl" TEXT,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "users_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "roles" (
        "id" UUID NOT NULL,
        "name" VARCHAR(100) NOT NULL,
        "slug" VARCHAR(100) NOT NULL,
        "description" VARCHAR(500),
        "isSystem" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "permissions" (
        "id" UUID NOT NULL,
        "key" VARCHAR(150) NOT NULL,
        "name" VARCHAR(120) NOT NULL,
        "description" VARCHAR(500),
        "group" VARCHAR(100) NOT NULL,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "user_roles" (
        "userId" UUID NOT NULL,
        "roleId" UUID NOT NULL,
        "assignedAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "user_roles_pkey" PRIMARY KEY ("userId", "roleId")
    );

-- CreateTable
CREATE TABLE
    "role_permissions" (
        "roleId" UUID NOT NULL,
        "permissionId" UUID NOT NULL,
        "assignedAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId", "permissionId")
    );

-- CreateTable
CREATE TABLE
    "sessions" (
        "id" UUID NOT NULL,
        "userId" UUID NOT NULL,
        "tokenHash" VARCHAR(255) NOT NULL,
        "userAgent" VARCHAR(500),
        "expiresAt" TIMESTAMPTZ (6) NOT NULL,
        "lastSeenAt" TIMESTAMPTZ (6),
        "revokedAt" TIMESTAMPTZ (6),
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "articles" (
        "id" UUID NOT NULL,
        "title" VARCHAR(255) NOT NULL,
        "slug" VARCHAR(300) NOT NULL,
        "excerpt" VARCHAR(500),
        "content" JSONB NOT NULL,
        "contentHtml" TEXT,
        "status" "ArticleStatus" NOT NULL DEFAULT 'DRAFT',
        "scheduledAt" TIMESTAMPTZ (6),
        "publishedAt" TIMESTAMPTZ (6),
        "archivedAt" TIMESTAMPTZ (6),
        "createdById" UUID NOT NULL,
        "updatedById" UUID,
        "reviewedById" UUID,
        "reviewedAt" TIMESTAMPTZ (6),
        "publishedById" UUID,
        "seoTitle" VARCHAR(255),
        "seoDescription" VARCHAR(320),
        "canonicalUrl" VARCHAR(2048),
        "noIndex" BOOLEAN NOT NULL DEFAULT false,
        "noFollow" BOOLEAN NOT NULL DEFAULT false,
        "ogTitle" VARCHAR(255),
        "ogDescription" VARCHAR(320),
        "ogImageUrl" TEXT,
        "twitterTitle" VARCHAR(255),
        "twitterDescription" VARCHAR(320),
        "twitterImageUrl" TEXT,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        "featuredImageId" UUID,
        "searchVector" tsvector,
        CONSTRAINT "articles_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "article_authors" (
        "id" UUID NOT NULL,
        "articleId" UUID NOT NULL,
        "userId" UUID NOT NULL,
        "role" "ArticleAuthorRole" NOT NULL,
        "position" INTEGER NOT NULL DEFAULT 0,
        "assignedAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "article_authors_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "article_revisions" (
        "id" UUID NOT NULL,
        "articleId" UUID NOT NULL,
        "version" INTEGER NOT NULL,
        "title" VARCHAR(255) NOT NULL,
        "slug" VARCHAR(300) NOT NULL,
        "excerpt" VARCHAR(500),
        "content" JSONB NOT NULL,
        "contentHtml" TEXT,
        "changeSummary" VARCHAR(500),
        "createdById" UUID NOT NULL,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "article_revisions_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "categories" (
        "id" UUID NOT NULL,
        "name" VARCHAR(120) NOT NULL,
        "slug" VARCHAR(150) NOT NULL,
        "description" VARCHAR(500),
        "seoTitle" VARCHAR(255),
        "seoDescription" VARCHAR(320),
        "canonicalUrl" VARCHAR(2048),
        "noIndex" BOOLEAN NOT NULL DEFAULT false,
        "noFollow" BOOLEAN NOT NULL DEFAULT false,
        "ogImageUrl" TEXT,
        "parentId" UUID,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "position" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "article_categories" (
        "articleId" UUID NOT NULL,
        "categoryId" UUID NOT NULL,
        "isPrimary" BOOLEAN NOT NULL DEFAULT false,
        "assignedAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "article_categories_pkey" PRIMARY KEY ("articleId", "categoryId")
    );

-- CreateTable
CREATE TABLE
    "tags" (
        "id" UUID NOT NULL,
        "name" VARCHAR(100) NOT NULL,
        "slug" VARCHAR(120) NOT NULL,
        "description" VARCHAR(300),
        "seoTitle" VARCHAR(255),
        "seoDescription" VARCHAR(320),
        "canonicalUrl" VARCHAR(2048),
        "noIndex" BOOLEAN NOT NULL DEFAULT false,
        "noFollow" BOOLEAN NOT NULL DEFAULT false,
        "ogImageUrl" TEXT,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "article_tags" (
        "articleId" UUID NOT NULL,
        "tagId" UUID NOT NULL,
        "assignedAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "article_tags_pkey" PRIMARY KEY ("articleId", "tagId")
    );

-- CreateTable
CREATE TABLE
    "media_assets" (
        "id" UUID NOT NULL,
        "provider" VARCHAR(50) NOT NULL DEFAULT 'cloudinary',
        "publicId" VARCHAR(500) NOT NULL,
        "providerAssetId" VARCHAR(255),
        "originalFilename" VARCHAR(255) NOT NULL,
        "displayName" VARCHAR(255),
        "mimeType" VARCHAR(150) NOT NULL,
        "format" VARCHAR(50) NOT NULL,
        "resourceType" "MediaResourceType" NOT NULL DEFAULT 'IMAGE',
        "secureUrl" TEXT NOT NULL,
        "width" INTEGER,
        "height" INTEGER,
        "fileSize" BIGINT NOT NULL,
        "altText" VARCHAR(500),
        "caption" VARCHAR(500),
        "description" TEXT,
        "checksum" VARCHAR(128),
        "metadata" JSONB,
        "status" "MediaStatus" NOT NULL DEFAULT 'PENDING',
        "uploadedById" UUID NOT NULL,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "media_variants" (
        "id" UUID NOT NULL,
        "mediaId" UUID NOT NULL,
        "variantKey" VARCHAR(100) NOT NULL,
        "publicId" VARCHAR(500) NOT NULL,
        "secureUrl" TEXT NOT NULL,
        "format" VARCHAR(50) NOT NULL,
        "width" INTEGER,
        "height" INTEGER,
        "fileSize" BIGINT NOT NULL,
        "transformation" JSONB,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "media_variants_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "affiliate_links" (
        "id" UUID NOT NULL,
        "productName" TEXT NOT NULL,
        "merchantName" TEXT NOT NULL,
        "destinationUrl" TEXT NOT NULL,
        "affiliateUrl" TEXT NOT NULL,
        "productPrice" DECIMAL(12, 2),
        "currency" VARCHAR(3),
        "status" "AffiliateLinkStatus" NOT NULL DEFAULT 'ACTIVE',
        "description" TEXT,
        "metadata" JSONB,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "affiliate_links_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "article_affiliate_links" (
        "id" UUID NOT NULL,
        "articleId" UUID NOT NULL,
        "affiliateLinkId" UUID NOT NULL,
        "buttonLabel" TEXT NOT NULL DEFAULT 'Check Price',
        "placement" TEXT NOT NULL DEFAULT 'CONTENT',
        "position" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "article_affiliate_links_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "affiliate_clicks" (
        "id" UUID NOT NULL,
        "articleAffiliateLinkId" UUID NOT NULL,
        "device" "AffiliateClickDevice" NOT NULL DEFAULT 'UNKNOWN',
        "browser" VARCHAR(100),
        "countryCode" VARCHAR(2),
        "referrerCategory" VARCHAR(50),
        "clickedAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "affiliate_clicks_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "site_settings" (
        "id" UUID NOT NULL,
        "key" VARCHAR(150) NOT NULL,
        "value" JSONB NOT NULL,
        "group" VARCHAR(100) NOT NULL DEFAULT 'GENERAL',
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "design_configurations" (
        "id" UUID NOT NULL,
        "name" TEXT NOT NULL DEFAULT 'Default Design',
        "config" JSONB NOT NULL,
        "status" "DesignConfigStatus" NOT NULL DEFAULT 'DRAFT',
        "version" INTEGER NOT NULL DEFAULT 1,
        "publishedAt" TIMESTAMPTZ (6),
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "design_configurations_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "theme_presets" (
        "id" UUID NOT NULL,
        "name" TEXT NOT NULL,
        "description" TEXT,
        "previewUrl" TEXT,
        "config" JSONB NOT NULL,
        "isSystem" BOOLEAN NOT NULL DEFAULT false,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "theme_presets_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "navigation_menus" (
        "id" UUID NOT NULL,
        "name" TEXT NOT NULL,
        "location" "MenuLocation" NOT NULL DEFAULT 'CUSTOM',
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "navigation_menus_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "menu_items" (
        "id" UUID NOT NULL,
        "menuId" UUID NOT NULL,
        "parentId" UUID,
        "label" TEXT NOT NULL,
        "url" TEXT,
        "target" TEXT NOT NULL DEFAULT '_self',
        "position" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "pages" (
        "id" UUID NOT NULL,
        "title" TEXT NOT NULL,
        "slug" TEXT NOT NULL,
        "description" TEXT,
        "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
        "isHomepage" BOOLEAN NOT NULL DEFAULT false,
        "publishedAt" TIMESTAMPTZ (6),
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        "seoTitle" VARCHAR(255),
        "seoDescription" VARCHAR(320),
        "canonicalUrl" VARCHAR(2048),
        "noIndex" BOOLEAN NOT NULL DEFAULT false,
        "noFollow" BOOLEAN NOT NULL DEFAULT false,
        "ogImageUrl" TEXT,
        CONSTRAINT "pages_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "page_sections" (
        "id" UUID NOT NULL,
        "pageId" UUID NOT NULL,
        "type" "PageSectionType" NOT NULL,
        "name" TEXT,
        "settings" JSONB NOT NULL,
        "position" INTEGER NOT NULL DEFAULT 0,
        "isEnabled" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "page_sections_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "redirects" (
        "id" UUID NOT NULL,
        "fromPath" VARCHAR(2048) NOT NULL,
        "toUrl" VARCHAR(2048) NOT NULL,
        "type" "RedirectType" NOT NULL DEFAULT 'PERMANENT',
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "hitCount" BIGINT NOT NULL DEFAULT 0,
        "lastHitAt" TIMESTAMPTZ (6),
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "redirects_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "sitemap_configuration" (
        "id" UUID NOT NULL,
        "key" TEXT NOT NULL DEFAULT 'default',
        "isEnabled" BOOLEAN NOT NULL DEFAULT true,
        "includeArticles" BOOLEAN NOT NULL DEFAULT true,
        "includeCategories" BOOLEAN NOT NULL DEFAULT true,
        "includeTags" BOOLEAN NOT NULL DEFAULT true,
        "includeAuthors" BOOLEAN NOT NULL DEFAULT true,
        "includePages" BOOLEAN NOT NULL DEFAULT true,
        "changeFrequency" TEXT NOT NULL DEFAULT 'weekly',
        "defaultPriority" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
        "lastGeneratedAt" TIMESTAMPTZ (6),
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "sitemap_configuration_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "robots_configuration" (
        "id" UUID NOT NULL,
        "key" TEXT NOT NULL DEFAULT 'default',
        "isEnabled" BOOLEAN NOT NULL DEFAULT true,
        "content" TEXT NOT NULL,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "robots_configuration_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "analytics_events" (
        "id" UUID NOT NULL,
        "eventType" "AnalyticsEventType" NOT NULL,
        "path" VARCHAR(2048) NOT NULL,
        "articleId" UUID,
        "device" "AnalyticsDeviceCategory" NOT NULL DEFAULT 'UNKNOWN',
        "countryCode" VARCHAR(2),
        "referrerCategory" VARCHAR(50),
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "analytics_daily_summaries" (
        "id" UUID NOT NULL,
        "date" DATE NOT NULL,
        "metric" VARCHAR(80) NOT NULL,
        "dimensionKey" VARCHAR(255) NOT NULL DEFAULT 'ALL',
        "value" BIGINT NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMPTZ (6) NOT NULL,
        CONSTRAINT "analytics_daily_summaries_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "notifications" (
        "id" UUID NOT NULL,
        "userId" UUID NOT NULL,
        "type" "NotificationType" NOT NULL,
        "title" VARCHAR(200) NOT NULL,
        "message" VARCHAR(1000) NOT NULL,
        "resourceType" VARCHAR(50),
        "resourceId" UUID,
        "isRead" BOOLEAN NOT NULL DEFAULT false,
        "readAt" TIMESTAMPTZ (6),
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
    );

-- CreateTable
CREATE TABLE
    "audit_logs" (
        "id" UUID NOT NULL,
        "actorId" UUID,
        "action" "AuditAction" NOT NULL,
        "resourceType" VARCHAR(100) NOT NULL,
        "resourceId" UUID,
        "description" VARCHAR(1000) NOT NULL,
        "oldValues" JSONB,
        "newValues" JSONB,
        "createdAt" TIMESTAMPTZ (6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
    );

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users" ("email");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users" ("status");

-- CreateIndex
CREATE INDEX "users_createdAt_idx" ON "users" ("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles" ("name");

-- CreateIndex
CREATE UNIQUE INDEX "roles_slug_key" ON "roles" ("slug");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions" ("key");

-- CreateIndex
CREATE INDEX "permissions_group_idx" ON "permissions" ("group");

-- CreateIndex
CREATE INDEX "user_roles_roleId_idx" ON "user_roles" ("roleId");

-- CreateIndex
CREATE INDEX "role_permissions_permissionId_idx" ON "role_permissions" ("permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions" ("tokenHash");

-- CreateIndex
CREATE INDEX "sessions_userId_expiresAt_idx" ON "sessions" ("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "sessions_expiresAt_idx" ON "sessions" ("expiresAt");

-- CreateIndex
CREATE INDEX "sessions_revokedAt_idx" ON "sessions" ("revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "articles_slug_key" ON "articles" ("slug");

-- CreateIndex
CREATE INDEX "articles_status_publishedAt_idx" ON "articles" ("status", "publishedAt");

-- CreateIndex
CREATE INDEX "articles_scheduledAt_idx" ON "articles" ("scheduledAt");

-- CreateIndex
CREATE INDEX "articles_createdById_idx" ON "articles" ("createdById");

-- CreateIndex
CREATE INDEX "articles_createdAt_idx" ON "articles" ("createdAt");

-- CreateIndex
CREATE INDEX "article_authors_userId_idx" ON "article_authors" ("userId");

-- CreateIndex
CREATE INDEX "article_authors_articleId_role_idx" ON "article_authors" ("articleId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "article_authors_articleId_userId_key" ON "article_authors" ("articleId", "userId");

-- CreateIndex
CREATE INDEX "article_revisions_createdById_idx" ON "article_revisions" ("createdById");

-- CreateIndex
CREATE INDEX "article_revisions_articleId_createdAt_idx" ON "article_revisions" ("articleId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "article_revisions_articleId_version_key" ON "article_revisions" ("articleId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories" ("slug");

-- CreateIndex
CREATE INDEX "categories_parentId_idx" ON "categories" ("parentId");

-- CreateIndex
CREATE INDEX "categories_isActive_position_idx" ON "categories" ("isActive", "position");

-- CreateIndex
CREATE INDEX "article_categories_categoryId_idx" ON "article_categories" ("categoryId");

-- CreateIndex
CREATE INDEX "article_categories_articleId_isPrimary_idx" ON "article_categories" ("articleId", "isPrimary");

-- CreateIndex
CREATE UNIQUE INDEX "tags_name_key" ON "tags" ("name");

-- CreateIndex
CREATE UNIQUE INDEX "tags_slug_key" ON "tags" ("slug");

-- CreateIndex
CREATE INDEX "article_tags_tagId_idx" ON "article_tags" ("tagId");

-- CreateIndex
CREATE INDEX "media_assets_uploadedById_idx" ON "media_assets" ("uploadedById");

-- CreateIndex
CREATE INDEX "media_assets_status_createdAt_idx" ON "media_assets" ("status", "createdAt");

-- CreateIndex
CREATE INDEX "media_assets_resourceType_idx" ON "media_assets" ("resourceType");

-- CreateIndex
CREATE INDEX "media_assets_mimeType_idx" ON "media_assets" ("mimeType");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_provider_publicId_key" ON "media_assets" ("provider", "publicId");

-- CreateIndex
CREATE UNIQUE INDEX "media_variants_mediaId_variantKey_key" ON "media_variants" ("mediaId", "variantKey");

-- CreateIndex
CREATE INDEX "affiliate_links_productName_idx" ON "affiliate_links" ("productName");

-- CreateIndex
CREATE INDEX "affiliate_links_merchantName_idx" ON "affiliate_links" ("merchantName");

-- CreateIndex
CREATE INDEX "affiliate_links_status_idx" ON "affiliate_links" ("status");

-- CreateIndex
CREATE INDEX "article_affiliate_links_articleId_position_idx" ON "article_affiliate_links" ("articleId", "position");

-- CreateIndex
CREATE INDEX "article_affiliate_links_affiliateLinkId_idx" ON "article_affiliate_links" ("affiliateLinkId");

-- CreateIndex
CREATE UNIQUE INDEX "article_affiliate_links_articleId_affiliateLinkId_placement_key" ON "article_affiliate_links" (
    "articleId",
    "affiliateLinkId",
    "placement",
    "position"
);

-- CreateIndex
CREATE INDEX "affiliate_clicks_articleAffiliateLinkId_clickedAt_idx" ON "affiliate_clicks" ("articleAffiliateLinkId", "clickedAt");

-- CreateIndex
CREATE INDEX "affiliate_clicks_clickedAt_idx" ON "affiliate_clicks" ("clickedAt");

-- CreateIndex
CREATE INDEX "affiliate_clicks_countryCode_clickedAt_idx" ON "affiliate_clicks" ("countryCode", "clickedAt");

-- CreateIndex
CREATE UNIQUE INDEX "site_settings_key_key" ON "site_settings" ("key");

-- CreateIndex
CREATE INDEX "site_settings_group_idx" ON "site_settings" ("group");

-- CreateIndex
CREATE INDEX "design_configurations_status_idx" ON "design_configurations" ("status");

-- CreateIndex
CREATE INDEX "design_configurations_createdAt_idx" ON "design_configurations" ("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "theme_presets_name_key" ON "theme_presets" ("name");

-- CreateIndex
CREATE INDEX "theme_presets_isActive_idx" ON "theme_presets" ("isActive");

-- CreateIndex
CREATE INDEX "navigation_menus_location_isActive_idx" ON "navigation_menus" ("location", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "navigation_menus_name_location_key" ON "navigation_menus" ("name", "location");

-- CreateIndex
CREATE INDEX "menu_items_menuId_position_idx" ON "menu_items" ("menuId", "position");

-- CreateIndex
CREATE INDEX "menu_items_parentId_idx" ON "menu_items" ("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "pages_slug_key" ON "pages" ("slug");

-- CreateIndex
CREATE INDEX "pages_status_idx" ON "pages" ("status");

-- CreateIndex
CREATE INDEX "pages_isHomepage_idx" ON "pages" ("isHomepage");

-- CreateIndex
CREATE INDEX "page_sections_pageId_isEnabled_idx" ON "page_sections" ("pageId", "isEnabled");

-- CreateIndex
CREATE INDEX "page_sections_type_idx" ON "page_sections" ("type");

-- CreateIndex
CREATE UNIQUE INDEX "page_sections_pageId_position_key" ON "page_sections" ("pageId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "redirects_fromPath_key" ON "redirects" ("fromPath");

-- CreateIndex
CREATE INDEX "redirects_isActive_idx" ON "redirects" ("isActive");

-- CreateIndex
CREATE INDEX "redirects_type_idx" ON "redirects" ("type");

-- CreateIndex
CREATE UNIQUE INDEX "sitemap_configuration_key_key" ON "sitemap_configuration" ("key");

-- CreateIndex
CREATE UNIQUE INDEX "robots_configuration_key_key" ON "robots_configuration" ("key");

-- CreateIndex
CREATE INDEX "analytics_events_eventType_createdAt_idx" ON "analytics_events" ("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "analytics_events_articleId_createdAt_idx" ON "analytics_events" ("articleId", "createdAt");

-- CreateIndex
CREATE INDEX "analytics_events_createdAt_idx" ON "analytics_events" ("createdAt");

-- CreateIndex
CREATE INDEX "analytics_daily_summaries_metric_date_idx" ON "analytics_daily_summaries" ("metric", "date");

-- CreateIndex
CREATE UNIQUE INDEX "analytics_daily_summaries_date_metric_dimensionKey_key" ON "analytics_daily_summaries" ("date", "metric", "dimensionKey");

-- CreateIndex
CREATE INDEX "notifications_userId_isRead_createdAt_idx" ON "notifications" ("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_createdAt_idx" ON "notifications" ("createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs" ("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_resourceType_resourceId_idx" ON "audit_logs" ("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs" ("action", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs" ("createdAt");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_featuredImageId_fkey" FOREIGN KEY ("featuredImageId") REFERENCES "media_assets" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_authors" ADD CONSTRAINT "article_authors_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_authors" ADD CONSTRAINT "article_authors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_revisions" ADD CONSTRAINT "article_revisions_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_revisions" ADD CONSTRAINT "article_revisions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_categories" ADD CONSTRAINT "article_categories_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_categories" ADD CONSTRAINT "article_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_tags" ADD CONSTRAINT "article_tags_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_tags" ADD CONSTRAINT "article_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "tags" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_variants" ADD CONSTRAINT "media_variants_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media_assets" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_affiliate_links" ADD CONSTRAINT "article_affiliate_links_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "article_affiliate_links" ADD CONSTRAINT "article_affiliate_links_affiliateLinkId_fkey" FOREIGN KEY ("affiliateLinkId") REFERENCES "affiliate_links" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affiliate_clicks" ADD CONSTRAINT "affiliate_clicks_articleAffiliateLinkId_fkey" FOREIGN KEY ("articleAffiliateLinkId") REFERENCES "article_affiliate_links" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "navigation_menus" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "menu_items" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_sections" ADD CONSTRAINT "page_sections_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "pages" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "articles" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Full-Text Search
-- Automatically update the article search vector.

CREATE OR REPLACE FUNCTION update_article_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW."searchVector" :=
        setweight(
            to_tsvector('simple', COALESCE(NEW."title", '')),
            'A'
        ) ||
        setweight(
            to_tsvector('simple', COALESCE(NEW."excerpt", '')),
            'B'
        ) ||
        setweight(
            to_tsvector('simple', COALESCE(NEW."contentHtml", '')),
            'C'
        );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
CREATE TRIGGER articles_search_vector_trigger
BEFORE INSERT OR UPDATE OF "title", "excerpt", "contentHtml"
ON "articles"
FOR EACH ROW
EXECUTE FUNCTION update_article_search_vector();

-- Create GIN index for faster searching
CREATE INDEX "articles_search_vector_idx"
ON "articles"
USING GIN ("searchVector");