-- CreateTable
CREATE TABLE "author_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "displayName" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(150) NOT NULL,
    "bio" TEXT,
    "avatarImageId" UUID,
    "websiteUrl" VARCHAR(2048),
    "socialLinks" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "author_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "author_profiles_userId_key" ON "author_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "author_profiles_slug_key" ON "author_profiles"("slug");

-- CreateIndex
CREATE INDEX "author_profiles_isActive_idx" ON "author_profiles"("isActive");

-- CreateIndex
CREATE INDEX "author_profiles_avatarImageId_idx" ON "author_profiles"("avatarImageId");

-- AddForeignKey
ALTER TABLE "author_profiles" ADD CONSTRAINT "author_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "author_profiles" ADD CONSTRAINT "author_profiles_avatarImageId_fkey" FOREIGN KEY ("avatarImageId") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
