# Release 1 Talent Media Storage Design

**Status:** Design only — no Supabase project, bucket, table, policy, or migration has been provisioned.
**Date:** 23 December 2026
**Scope:** Talent portfolio photos and videos that must be visible from a shared public Talent profile.

## Product rules

1. Every portfolio photo/video uploaded and saved by a Talent is included in the Talent's public portfolio by default. The Talent does not need to select each work for publication separately.
2. A portfolio work may contain up to three media files, each image or video.
3. Stories are separate from permanent portfolio media. Stories are follower-only, expire from the feed after 24 hours, and remain in the Talent's private archive according to the retention policy.
4. Public profile visitors can view published portfolio media without signing in. They cannot access drafts, account information, private Story archives, payment evidence, or booking documents.
5. Removing a work or media item must remove it from public listing immediately. Physical deletion follows a separately approved retention/deletion policy.
6. A public profile must be read-only and must not expose Talent Studio controls.

## Recommended storage layout

Use Supabase Storage with two buckets:

| Bucket | Access | Purpose |
|---|---|---|
| `talent-portfolio-public` | Public read; authenticated owner upload/update/delete through strict Storage policies | Only media that has passed validation and is published to the public portfolio |
| `talent-media-private` | Private; owner and authorized server workflows only | Draft media and private Story media/archive |

Do not place payment evidence, identity documents, agreements, or other sensitive files in the public bucket.

A public bucket makes object retrieval public to anyone who knows or obtains its URL. Therefore, only explicitly published portfolio media may be copied or moved there. Draft uploads must remain in the private bucket.

## Metadata model (proposed, not migrated)

### `talent_media`

- `id` UUID primary key
- `talent_id` UUID foreign key to the authenticated Talent profile
- `portfolio_work_id` UUID foreign key to the portfolio work
- `bucket_id` constrained to the two approved buckets
- `object_path` unique storage object path; never accept arbitrary client paths
- `media_kind` image/video
- `mime_type`, `byte_size`, `width`, `height`, `duration_seconds`
- `display_order` integer 1–3
- `publication_status` draft/published/hidden/removed
- `created_at`, `updated_at`, `published_at`, `removed_at`

### `talent_portfolio_works`

- `id` UUID primary key
- `talent_id` UUID owner
- `title`, `description`, `category`
- `publication_status` draft/published/hidden/removed
- `created_at`, `updated_at`, `published_at`

The public profile query returns only works with `publication_status='published'` and media with `publication_status='published'` in the public bucket. It returns only the public fields required to render the gallery. Do not expose owner IDs beyond opaque public profile identifiers or any private metadata.

## Authorization and Storage policies

- Enable RLS on every exposed metadata table.
- Authenticated Talent can read and mutate only rows where the Talent profile belongs to `auth.uid()`.
- UPDATE policies must include both `USING` and `WITH CHECK`; prevent changing `talent_id`, bucket, or object path to another user's namespace.
- Public visitors receive read-only access only to published portfolio work/media records and public bucket objects.
- Do not use `user_metadata` for authorization. Resolve role and ownership through trusted profile relationships or `app_metadata`.
- Storage object paths use an ownership prefix such as `{talent_profile_id}/{work_id}/{media_id}.{ext}`. Validate ownership against the metadata row; a path prefix alone is not the complete authorization check.
- Draft/Story archive objects remain private and are delivered only through authenticated, short-lived signed URLs when needed.
- Never expose a Supabase service-role/secret key in browser code or any `NEXT_PUBLIC_` variable.

## Upload and publish workflow

1. Authenticate Talent and verify the Talent profile is active.
2. Validate file count (maximum three per work), MIME type by inspecting file content, extension, file size, and video duration. Do not trust the browser-supplied MIME type alone.
3. Upload to the private bucket under a server-generated object path.
4. Create metadata rows with draft status. Do not show draft media on public profile.
5. Run malware/content safety checks and optional transcoding/thumbnail generation before publication.
6. On Talent save/publish, validate ownership and work/media count, then move/copy approved objects to the public bucket and atomically update metadata status. If any step fails, retain a recoverable draft and do not expose partial publication.
7. Public profile fetches only published metadata and uses stable public object URLs.
8. On removal, immediately set publication status to hidden/removed so the gallery no longer lists the media; clean up objects asynchronously after retention checks.

## Limits and operational controls

- Preserve the existing product limit of three media files per portfolio work.
- Set a configurable upload-size limit after video hosting/transcoding cost and performance validation. The current 100 MB browser check is only a UI guard, not a server security boundary.
- Consider transcoding videos to web-friendly MP4/H.264 and generating poster thumbnails; preserve original upload only if retention/storage policy permits.
- Add rate limits, upload quotas, and audit events for upload, publish, hide, and delete.
- Add CDN/cache invalidation or versioned object URLs for removal and replacement.
- Do not use public media URLs for private content.
- Keep logs free of signed URLs, tokens, and private object paths.

## Acceptance tests

1. Talent A uploads and publishes one image and one video; both appear on the public profile without a separate featured/selection action.
2. Talent A publishes a work containing three media files; all three render in order.
3. Talent B cannot list, read, overwrite, move, or delete Talent A's private or draft media.
4. An unauthenticated visitor can retrieve published portfolio media and public metadata only.
5. An unauthenticated visitor cannot retrieve private Story media, draft portfolio files, payment evidence, or booking documents.
6. A hidden/removed media item disappears from the public profile even if the object still exists pending cleanup.
7. Uploading four media files, an unsupported MIME type, or an oversized file is rejected server-side.
8. Failed publication does not leave a partially public work.
9. Shared public profile works after refresh, in a separate browser, and on another device.
10. The public profile contains no Studio tabs, edit controls, private Story archive, or account settings.

## Dependencies and release gate

- Requires an active Supabase project and validated Auth, Storage, database, and RLS configuration.
- Requires a persistent Talent profile identity and ownership relationship.
- Requires a migration and policies reviewed against the current Release 1 schema baseline.
- Requires provider/legal, data-retention, and cost validation for public media hosting.
- No project or storage resources should be provisioned without explicit approval; no paid resources should be created without a separate explicit approval.
- Physical schema migrations remain paused until the user explicitly authorizes implementation.
