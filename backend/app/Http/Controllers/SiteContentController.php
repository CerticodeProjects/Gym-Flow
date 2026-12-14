<?php

namespace App\Http\Controllers;

use App\Models\SiteContent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class SiteContentController extends Controller
{
    private const DEFAULT_PAGE_KEY = 'home';

    private function getOrCreatePage(string $pageKey = self::DEFAULT_PAGE_KEY): SiteContent
    {
        return SiteContent::firstOrCreate(
            ['page_key' => $pageKey],
            [
                'draft_json' => [],
                'published_json' => [],
            ]
        );
    }

    private function normalizeMap(mixed $value): array
    {
        return is_array($value) ? $value : [];
    }

    private function hasDiff(array $draft, array $published): bool
    {
        return json_encode($draft) !== json_encode($published);
    }

    /**
     * GET /api/v1/site-content
     * Public endpoint consumed by the live GymFlow marketing website.
     */
    public function publicPublished(Request $request): JsonResponse
    {
        $pageKey = (string) $request->query('page', self::DEFAULT_PAGE_KEY);
        $record = SiteContent::where('page_key', $pageKey)->first();

        $published = $record ? $this->normalizeMap($record->published_json) : [];

        return response()->json([
            'success' => true,
            'page_key' => $pageKey,
            'content' => (object) $published,
            'published_at' => $record?->published_at?->toIso8601String(),
        ]);
    }

    /**
     * GET /api/v1/admin/cms
     * Admin endpoint returning both draft and published states for the Canva editor.
     */
    public function adminShow(Request $request): JsonResponse
    {
        $pageKey = (string) $request->query('page', self::DEFAULT_PAGE_KEY);
        $record = $this->getOrCreatePage($pageKey);

        $draft = $this->normalizeMap($record->draft_json);
        $published = $this->normalizeMap($record->published_json);

        return response()->json([
            'success' => true,
            'page_key' => $pageKey,
            'draft' => (object) $draft,
            'published' => (object) $published,
            'has_unpublished_changes' => $this->hasDiff($draft, $published),
            'published_at' => $record->published_at?->toIso8601String(),
            'updated_at' => $record->updated_at?->toIso8601String(),
        ]);
    }

    /**
     * PUT /api/v1/admin/cms/draft
     * Saves visual editor draft changes without affecting live visitors until published.
     */
    public function adminSaveDraft(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'page_key' => ['sometimes', 'string', 'max:64'],
            'content' => ['required', 'array'],
        ]);

        $pageKey = $validated['page_key'] ?? self::DEFAULT_PAGE_KEY;
        $record = $this->getOrCreatePage($pageKey);

        $draft = $this->normalizeMap($validated['content']);
        $record->draft_json = $draft;
        $record->updated_by = $request->user()?->id;
        $record->save();

        $published = $this->normalizeMap($record->published_json);

        return response()->json([
            'success' => true,
            'page_key' => $pageKey,
            'draft' => (object) $draft,
            'published' => (object) $published,
            'has_unpublished_changes' => $this->hasDiff($draft, $published),
            'published_at' => $record->published_at?->toIso8601String(),
            'updated_at' => $record->updated_at?->toIso8601String(),
        ]);
    }

    /**
     * POST /api/v1/admin/cms/publish
     * Publishes current draft (or supplied content payload) to the live public website.
     */
    public function adminPublish(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'page_key' => ['sometimes', 'string', 'max:64'],
            'content' => ['sometimes', 'array'],
        ]);

        $pageKey = $validated['page_key'] ?? self::DEFAULT_PAGE_KEY;
        $record = $this->getOrCreatePage($pageKey);

        if (array_key_exists('content', $validated)) {
            $record->draft_json = $this->normalizeMap($validated['content']);
        }

        $draft = $this->normalizeMap($record->draft_json);
        $record->published_json = $draft;
        $record->published_at = now();
        $record->updated_by = $request->user()?->id;
        $record->save();

        return response()->json([
            'success' => true,
            'page_key' => $pageKey,
            'draft' => (object) $draft,
            'published' => (object) $draft,
            'has_unpublished_changes' => false,
            'published_at' => $record->published_at?->toIso8601String(),
            'updated_at' => $record->updated_at?->toIso8601String(),
        ]);
    }

    /**
     * POST /api/v1/admin/cms/reset
     * scope = 'discard_draft' (revert draft to published)
     * scope = 'defaults' (reset draft to empty defaults; optionally publish immediately)
     */
    public function adminReset(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'page_key' => ['sometimes', 'string', 'max:64'],
            'scope' => ['sometimes', 'in:discard_draft,defaults'],
            'publish' => ['sometimes', 'boolean'],
        ]);

        $pageKey = $validated['page_key'] ?? self::DEFAULT_PAGE_KEY;
        $scope = $validated['scope'] ?? 'defaults';
        $shouldPublish = (bool) ($validated['publish'] ?? false);

        $record = $this->getOrCreatePage($pageKey);

        if ($scope === 'discard_draft') {
            $record->draft_json = $this->normalizeMap($record->published_json);
        } else {
            $record->draft_json = [];
            if ($shouldPublish) {
                $record->published_json = [];
                $record->published_at = now();
            }
        }

        $record->updated_by = $request->user()?->id;
        $record->save();

        $draft = $this->normalizeMap($record->draft_json);
        $published = $this->normalizeMap($record->published_json);

        return response()->json([
            'success' => true,
            'page_key' => $pageKey,
            'draft' => (object) $draft,
            'published' => (object) $published,
            'has_unpublished_changes' => $this->hasDiff($draft, $published),
            'published_at' => $record->published_at?->toIso8601String(),
            'updated_at' => $record->updated_at?->toIso8601String(),
        ]);
    }

    /**
     * POST /api/v1/admin/cms/upload
     * Uploads an image asset for the Canva visual editor and returns its public URL.
     */
    public function adminUploadImage(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'file', 'mimes:jpeg,jpg,png,webp,gif,svg', 'max:8192'],
        ]);

        $file = $request->file('image');
        $uploadDir = public_path('uploads/cms');
        if (!File::isDirectory($uploadDir)) {
            File::makeDirectory($uploadDir, 0755, true);
        }

        $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
        $filename = 'cms-' . now()->format('Ymd-His') . '-' . Str::random(8) . '.' . $ext;
        $file->move($uploadDir, $filename);

        $relativePath = '/uploads/cms/' . $filename;
        $fullUrl = rtrim($request->getSchemeAndHttpHost(), '/') . $relativePath;

        return response()->json([
            'success' => true,
            'url' => $fullUrl,
            'path' => $relativePath,
        ], 201);
    }
}
