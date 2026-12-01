"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Icon } from "@/components/ui/icons";
import { createBlogPostSchema, type CreateBlogPostFormValues } from "@/lib/validation";
import { fromDatetimeLocalValue, toDatetimeLocalValue, toValidDate } from "@/lib/format-date";
import { slugify } from "@/lib/slug";
import type { BlogPostRecord } from "@/lib/blog-types";
import { listActiveBlogCategories } from "@/lib/blog-category-api";
import type { BlogCategoryRecord } from "@/lib/blog-category-types";
import { uploadMediaFile } from "@/lib/media-api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import BlogRichTextEditor from "@/components/blogs/RichTextEditorLazy";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import FormSection from "@/components/ui/form-section";
import ContentQualityPanel from "@/components/ui/content-quality-panel";
import FormActionBar from "@/components/ui/form-action-bar";
import SlugAvailabilityHint from "@/components/ui/slug-availability-hint";
import { useSlugAvailability } from "@/components/ui/use-slug-availability";
import { useDraftAutosave } from "@/components/ui/use-draft-autosave";

function countWords(html: string) {
  const text = html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ");
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

const inputClass =
  "w-full h-11 px-3 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand";
const textareaClass =
  "w-full px-3 py-2.5 rounded-lg border border-line bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand resize-y min-h-[88px]";

interface BlogFormProps {
  initialData?: BlogPostRecord | null;
  isSaving?: boolean;
  onSubmit: (data: CreateBlogPostFormValues) => Promise<void>;
  onCancel: () => void;
}

function FeaturedToggleField({
  label,
  enabled,
  onChange,
}: {
  label: string;
  enabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3">
      <span className="text-sm font-medium text-ink-soft">{label}</span>
      <ToggleSwitch checked={enabled} onCheckedChange={onChange} />
    </div>
  );
}

export default function BlogForm({
  initialData,
  isSaving = false,
  onSubmit,
  onCancel,
}: BlogFormProps) {
  const isEdit = Boolean(initialData);
  const [categories, setCategories] = useState<Pick<BlogCategoryRecord, "id" | "name">[]>([]);
  const [tagsInput, setTagsInput] = useState(initialData?.tags.join(", ") ?? "");
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const featuredImageInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm<CreateBlogPostFormValues>({
    resolver: zodResolver(createBlogPostSchema),
    defaultValues: {
      title: initialData?.title ?? "",
      slug: initialData?.slug ?? "",
      excerpt: initialData?.excerpt ?? "",
      content: initialData?.content ?? "",
      featured_image_path: initialData?.featured_image_path ?? "",
      category_id: initialData?.category_id ?? null,
      author_name: initialData?.author_name ?? "",
      status: initialData?.status ?? "draft",
      is_featured: initialData?.is_featured ?? false,
      published_at: toDatetimeLocalValue(initialData?.published_at),
      seo_meta_title: initialData?.seo_meta_title ?? "",
      seo_meta_description: initialData?.seo_meta_description ?? "",
      tags: initialData?.tags ?? [],
      related_package_ids: initialData?.related_package_ids ?? [],
    },
  });

  const nameValue = useWatch({ control, name: "title" }) ?? "";
  const slugValue = useWatch({ control, name: "slug" }) ?? "";
  const featuredImagePath = useWatch({ control, name: "featured_image_path" }) ?? "";
  const statusValue = useWatch({ control, name: "status" }) ?? "draft";
  const contentValue = useWatch({ control, name: "content" }) ?? "";
  const seoTitleCount = (useWatch({ control, name: "seo_meta_title" }) ?? "").length;
  const seoDescriptionCount = (useWatch({ control, name: "seo_meta_description" }) ?? "").length;
  const contentWordCount = countWords(contentValue);
  const [slugTouched, setSlugTouched] = useState(false);
  const slugAvailability = useSlugAvailability({
    slug: slugValue,
    kind: "blog",
    excludeId: initialData?.id,
  });

  const draft = useDraftAutosave<CreateBlogPostFormValues>({
    scopeKey: `blog:${initialData?.id ?? "new"}`,
    watch,
    reset,
    getExtra: () => ({ tagsInput }),
    applyExtra: (extra) => {
      if (typeof extra.tagsInput === "string") setTagsInput(extra.tagsInput);
    },
  });

  async function handleFeaturedImageUpload(file: File) {
    setImageUploadError(null);
    setImageUploading(true);
    try {
      const result = await uploadMediaFile(file);
      setValue("featured_image_path", result.url, { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      setImageUploadError(error instanceof Error ? error.message : "Image upload failed");
    } finally {
      setImageUploading(false);
    }
  }

  useEffect(() => {
    listActiveBlogCategories()
      .then((result) => setCategories(result.categories))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (initialData) {
      reset({
        title: initialData.title,
        slug: initialData.slug,
        excerpt: initialData.excerpt ?? "",
        content: initialData.content ?? "",
        featured_image_path: initialData.featured_image_path ?? "",
        category_id: initialData.category_id ?? null,
        author_name: initialData.author_name ?? "",
        status: initialData.status,
        is_featured: initialData.is_featured,
        published_at: toDatetimeLocalValue(initialData.published_at),
        seo_meta_title: initialData.seo_meta_title ?? "",
        seo_meta_description: initialData.seo_meta_description ?? "",
        tags: initialData.tags,
        related_package_ids: initialData.related_package_ids ?? [],
      });
      setTagsInput(initialData.tags.join(", "));
      queueMicrotask(() => setSlugTouched(true));
    }
  }, [initialData, reset]);

  useEffect(() => {
    if (!slugTouched && nameValue && !isEdit) {
      setValue("slug", slugify(nameValue));
    }
  }, [nameValue, slugTouched, setValue, isEdit]);

  async function handleFormSubmit(data: CreateBlogPostFormValues) {
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const publishedAt = fromDatetimeLocalValue(data.published_at);
    const requestedStatus = data.status ?? "draft";
    const publishDate = toValidDate(publishedAt);
    const status =
      requestedStatus === "published" && publishDate && publishDate.getTime() > Date.now()
        ? "scheduled"
        : requestedStatus;
    await onSubmit({
      ...data,
      title: data.title.trim(),
      slug: data.slug?.trim() || undefined,
      excerpt: data.excerpt?.trim() || null,
      content: data.content || null,
      featured_image_path: data.featured_image_path?.trim() || null,
      author_name: data.author_name?.trim() || null,
      category_id: data.category_id ?? null,
      status,
      published_at: publishedAt,
      tags,
      related_package_ids: data.related_package_ids ?? [],
    });
    draft.discard();
  }

  return (
    <form
      onSubmit={handleSubmit(handleFormSubmit, (formErrors) => {
        const first = Object.values(formErrors)[0];
        const message =
          first && typeof first === "object" && "message" in first && first.message
            ? String(first.message)
            : "Please fix the highlighted fields before saving.";
        const titleEl = document.getElementById("title");
        titleEl?.scrollIntoView({ behavior: "smooth", block: "center" });
        window.alert(message);
      })}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <FormSection
            icon="FileText"
            title="Post details"
            description="Title, URL and the summary shown in blog listings and search results."
          >
          <div>
            <Label htmlFor="title" className="block text-sm font-semibold text-ink-soft mb-1.5">
              Title <span className="text-red-500">*</span>
            </Label>
            <Input id="title" className={inputClass} {...register("title")} />
            {errors.title && <p className="mt-1 text-xs text-danger">{errors.title.message}</p>}
          </div>

          <div>
            <Label htmlFor="slug" className="block text-sm font-semibold text-ink-soft mb-1.5">
              URL Slug
            </Label>
            <Input
              id="slug"
              className={inputClass}
              {...register("slug", { onChange: () => setSlugTouched(true) })}
            />
            <p className="mt-1 text-xs text-ink-subtle">Auto-generated from title if left blank.</p>
            <SlugAvailabilityHint
              state={slugAvailability}
              onUseSuggestion={(suggestion) =>
                setValue("slug", suggestion, { shouldDirty: true, shouldValidate: true })
              }
            />
            {errors.slug && <p className="mt-1 text-xs text-danger">{errors.slug.message}</p>}
          </div>

          <div>
            <Label htmlFor="excerpt" className="block text-sm font-semibold text-ink-soft mb-1.5">
              Excerpt
            </Label>
            <Textarea
              id="excerpt"
              className={textareaClass}
              rows={3}
              placeholder="Short summary shown in blog listings and search results."
              {...register("excerpt")}
            />
          </div>
          </FormSection>

          <FormSection
            icon="Pencil"
            title="Content"
            description="Write the post body. Formatting is preserved when you publish."
            actions={
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-subtle">
                {contentWordCount} {contentWordCount === 1 ? "word" : "words"}
              </span>
            }
          >
          <div>
            <Label htmlFor="content" className="block text-sm font-semibold text-ink-soft mb-1.5">
              Content
            </Label>
            <Controller
              control={control}
              name="content"
              render={({ field }) => (
                <BlogRichTextEditor
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="Write your blog content. HTML is supported."
                />
              )}
            />
          </div>
          <ContentQualityPanel
            html={contentValue}
            onApplyFix={(nextHtml) =>
              setValue("content", nextHtml, { shouldDirty: true, shouldValidate: true })
            }
            className="mt-3"
          />
          </FormSection>

        </div>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <FormSection
            icon="Settings"
            title="Publishing"
            description="Status, category, author and scheduling."
          >

            <div>
              <Label htmlFor="status" className="block text-sm font-semibold text-ink-soft mb-1.5">
                Status
              </Label>
              <NativeSelect id="status" className={inputClass} {...register("status")}>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </NativeSelect>
              {statusValue === "pending_review" && (
                <p className="mt-1 text-xs text-ink-subtle">
                  Submitted for approval. An approver can publish or return it to draft.
                </p>
              )}
            </div>

            <div>
              <Label
                htmlFor="category_id"
                className="block text-sm font-semibold text-ink-soft mb-1.5"
              >
                Category
              </Label>
              <Controller
                control={control}
                name="category_id"
                render={({ field }) => (
                  <NativeSelect
                    id="category_id"
                    className={inputClass}
                    value={field.value == null ? "" : String(field.value)}
                    onChange={(e) => {
                      const value = e.target.value;
                      field.onChange(value === "" ? null : Number(value));
                    }}
                    onBlur={field.onBlur}
                    ref={field.ref}
                  >
                    <option value="">No category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              />
              {errors.category_id && (
                <p className="mt-1 text-xs text-danger">{errors.category_id.message}</p>
              )}
            </div>

            <div>
              <Label
                htmlFor="author_name"
                className="block text-sm font-semibold text-ink-soft mb-1.5"
              >
                Author Name
              </Label>
              <Input
                id="author_name"
                className={inputClass}
                placeholder="Fayyaz Travels Team"
                {...register("author_name")}
              />
            </div>

            <Controller
              control={control}
              name="is_featured"
              render={({ field }) => (
                <FeaturedToggleField
                  label="Featured Post"
                  enabled={field.value ?? false}
                  onChange={field.onChange}
                />
              )}
            />

            <div>
              <Label
                htmlFor="published_at"
                className="block text-sm font-semibold text-ink-soft mb-1.5"
              >
                Schedule publish (SGT)
                {statusValue === "scheduled" && <span className="text-red-500"> *</span>}
              </Label>
              <Input
                id="published_at"
                type="datetime-local"
                className={inputClass}
                {...register("published_at", {
                  onChange: (event) => {
                    const value = String(event.target.value ?? "");
                    const publishDate = toValidDate(fromDatetimeLocalValue(value));
                    if (
                      publishDate &&
                      publishDate.getTime() > Date.now() &&
                      (statusValue === "published" || statusValue === "draft")
                    ) {
                      setValue("status", "scheduled", { shouldDirty: true });
                    }
                  },
                })}
              />
              <p className="mt-1 text-xs text-ink-subtle">
                {statusValue === "scheduled"
                  ? "Required. Cron will publish this post automatically at this Singapore (SGT) time. It will appear under Scheduled Posts."
                  : statusValue === "published"
                    ? "Times are Singapore (SGT). Leave blank to publish now. A future date switches status to Scheduled."
                    : "Times are Singapore (SGT). Pick a future date/time to auto-set status to Scheduled for auto-publish."}
              </p>
              {errors.published_at && (
                <p className="mt-1 text-xs text-danger">{errors.published_at.message}</p>
              )}
            </div>
          </FormSection>

          <FormSection
            icon="Image"
            title="Media & tags"
            description="Featured image and comma separated tags."
          >

            <div>
              <Label className="block text-sm font-semibold text-ink-soft mb-1.5">
                Featured Image
              </Label>
              <input
                ref={featuredImageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void handleFeaturedImageUpload(file);
                }}
              />
              <input type="hidden" {...register("featured_image_path")} />

              {featuredImagePath ? (
                <div className="space-y-3">
                  <div className="overflow-hidden rounded-lg border border-line bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={featuredImagePath}
                      alt="Featured preview"
                      className="h-40 w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={imageUploading}
                      onClick={() => featuredImageInputRef.current?.click()}
                      className="h-9 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink-soft hover:bg-surface-muted"
                    >
                      {imageUploading ? "Uploading…" : "Replace image"}
                    </Button>
                    <Button
                      type="button"
                      disabled={imageUploading}
                      onClick={() => {
                        setImageUploadError(null);
                        setValue("featured_image_path", "", {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                      className="h-9 rounded-lg border border-danger bg-surface px-3 text-xs font-semibold text-danger hover:bg-danger-soft"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={imageUploading}
                  onClick={() => featuredImageInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong bg-surface-muted px-4 py-8 text-center transition-colors hover:border-brand hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface">
                    <Icon name="Upload" size={18} className="text-brand" />
                  </span>
                  <span className="text-sm font-semibold text-ink-soft">
                    {imageUploading ? "Uploading…" : "Upload featured image"}
                  </span>
                  <span className="text-xs text-ink-subtle">JPG, PNG, GIF, or WebP</span>
                </button>
              )}

              {imageUploadError && (
                <p className="mt-2 text-xs text-danger">{imageUploadError}</p>
              )}
            </div>

            <div>
              <Label htmlFor="tags" className="block text-sm font-semibold text-ink-soft mb-1.5">
                Tags
              </Label>
              <Input
                id="tags"
                className={inputClass}
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="travel, dubai, tips"
              />
              <p className="mt-1 text-xs text-ink-subtle">Comma-separated tags</p>
            </div>
          </FormSection>

          <FormSection
            icon="Globe"
            title="SEO"
            description="Meta title and description used by search engines."
          >
            <div>
              <Label
                htmlFor="seo_meta_title"
                className="flex items-center justify-between gap-2 text-sm font-semibold text-ink-soft mb-1.5"
              >
                Meta Title
                <span className={seoTitleCount > 60 ? "text-[11px] font-medium text-danger" : "text-[11px] font-medium text-ink-subtle"}>
                  {seoTitleCount}/60
                </span>
              </Label>
              <Input id="seo_meta_title" className={inputClass} {...register("seo_meta_title")} />
            </div>
            <div>
              <Label
                htmlFor="seo_meta_description"
                className="flex items-center justify-between gap-2 text-sm font-semibold text-ink-soft mb-1.5"
              >
                Meta Description
                <span className={seoDescriptionCount > 160 ? "text-[11px] font-medium text-danger" : "text-[11px] font-medium text-ink-subtle"}>
                  {seoDescriptionCount}/160
                </span>
              </Label>
              <Textarea
                id="seo_meta_description"
                className={textareaClass}
                rows={3}
                {...register("seo_meta_description")}
              />
            </div>
          </FormSection>
        </aside>
      </div>

      {slugValue && (
        <p className="flex items-center gap-1.5 text-xs text-ink-subtle">
          <Icon name="Globe" size={13} className="text-ink-subtle" />
          Preview URL: <span className="font-mono text-ink-soft">/blog/{slugValue}</span>
        </p>
      )}

      <FormActionBar
        savedAt={draft.savedAt}
        hasDraft={draft.hasDraft}
        onRestore={() => draft.restore()}
        onDiscard={() => draft.discard()}
      >
        <Button variant="outline"
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="h-11 px-5 rounded-xl border border-danger/40 text-sm font-semibold text-danger hover:bg-danger-soft disabled:opacity-50"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="btn-blue-1 inline-flex h-11 px-5 items-center gap-2 text-sm font-semibold rounded-lg hover:opacity-90 disabled:opacity-50 shadow-sm border-transparent"
        >
          {isSaving && <Icon name="Loader2" size={16} className="animate-spin" />}
          {isSaving ? "Saving…" : isEdit ? "Update Post" : "Create Post"}
        </Button>
      </FormActionBar>
    </form>
  );
}
