"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { AdminUser } from "@/lib/auth-types";
import {
  userFormSchema,
  type CreateUserFormValues,
  type UserFormValues,
} from "@/lib/auth-validation";
import { formatRoleLabel, ROLE_LABELS } from "@/lib/user-types";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { isValidRoleKey, normalizeRoleKey, rememberKnownRole } from "@/lib/role-catalog";

interface UserFormModalProps {
  mode: "create" | "edit";
  initialUser?: AdminUser | null;
  availableRoles?: string[];
  onRoleAdded?: (role: string) => void;
  isSaving?: boolean;
  onSubmit: (data: CreateUserFormValues | {
    fullName: string;
    role: AdminUser["role"];
    isActive: boolean;
  }) => void;
  onCancel: () => void;
}

export default function UserFormModal({
  mode,
  initialUser,
  availableRoles = [],
  onRoleAdded,
  isSaving = false,
  onSubmit,
  onCancel
}: UserFormModalProps) {
  const [localRoles, setLocalRoles] = useState<string[]>([]);
  const [showAddRole, setShowAddRole] = useState(false);
  const [newRoleDraft, setNewRoleDraft] = useState("");
  const [roleError, setRoleError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema(mode)),
    defaultValues: {
      fullName: initialUser?.fullName ?? "",
      email: initialUser?.email ?? "",
      password: "",
      role: initialUser?.role ?? "admin",
      isActive: initialUser?.isActive ?? true,
    },
  });

  const roleOptions = useMemo(() => {
    return Array.from(
      new Set(
        [
          "admin",
          "super_admin",
          ...availableRoles,
          ...localRoles,
          initialUser?.role ?? "",
        ].filter(Boolean)
      )
    );
  }, [availableRoles, localRoles, initialUser?.role]);

  function addRole() {
    const normalized = normalizeRoleKey(newRoleDraft);
    if (!normalized) {
      setRoleError("Role is required");
      return;
    }
    if (!isValidRoleKey(normalized)) {
      setRoleError("Use 2+ lowercase letters, numbers, and underscore only");
      return;
    }
    if (roleOptions.includes(normalized)) {
      setValue("role", normalized, { shouldValidate: true });
      setShowAddRole(false);
      setNewRoleDraft("");
      setRoleError(null);
      return;
    }
    rememberKnownRole(normalized);
    setLocalRoles((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
    onRoleAdded?.(normalized);
    setValue("role", normalized, { shouldValidate: true });
    setShowAddRole(false);
    setNewRoleDraft("");
    setRoleError(null);
  }

  const submit = (values: UserFormValues) => {
    if (mode === "create") {
      onSubmit({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
      });
      return;
    }
    onSubmit({
      fullName: values.fullName.trim(),
      role: values.role,
      isActive: values.isActive,
    });
  };

  return <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      <div>
        <Label className="block text-sm font-medium text-ink-soft mb-1.5">Full name</Label>
        <Input type="text" {...register("fullName")} aria-invalid={errors.fullName ? true : undefined} className="w-full h-10 px-3 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand" />
        {errors.fullName && (
          <p className="mt-1 text-xs text-danger">{errors.fullName.message}</p>
        )}
      </div>

      {mode === "create" && <>
          <div>
            <Label className="block text-sm font-medium text-ink-soft mb-1.5">Email</Label>
            <Input type="email" {...register("email")} aria-invalid={errors.email ? true : undefined} className="w-full h-10 px-3 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand" />
            {errors.email && (
              <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
            )}
          </div>
          <div>
            <Label className="block text-sm font-medium text-ink-soft mb-1.5">Password</Label>
            <Input type="password" {...register("password")} aria-invalid={errors.password ? true : undefined} className="w-full h-10 px-3 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand" />
            {errors.password ? (
              <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
            ) : (
              <p className="mt-1 text-xs text-ink-subtle">
                At least 8 characters with a letter and a number.
              </p>
            )}
          </div>
        </>}

      {mode === "edit" && <div>
          <Label className="block text-sm font-medium text-ink-soft mb-1.5">Email</Label>
          <Input type="email" value={initialUser?.email ?? getValues("email")} disabled className="w-full h-10 px-3 rounded-lg border border-line bg-surface-muted text-sm text-ink-muted" />
        </div>}

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <Label className="block text-sm font-medium text-ink-soft">Role</Label>
          <button
            type="button"
            onClick={() => {
              setShowAddRole((prev) => !prev);
              setRoleError(null);
            }}
            className="text-xs font-semibold text-brand hover:underline"
          >
            + Add Role
          </button>
        </div>
        <NativeSelect {...register("role")} aria-invalid={errors.role ? true : undefined} className="w-full h-10 px-3 rounded-lg border border-line text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand">
          {roleOptions.map((roleOption) => (
            <option key={roleOption} value={roleOption}>
              {ROLE_LABELS[roleOption] ?? formatRoleLabel(roleOption)}
            </option>
          ))}
        </NativeSelect>
        {errors.role && (
          <p className="mt-1 text-xs text-danger">{errors.role.message}</p>
        )}
        {showAddRole && (
          <div className="mt-2 flex flex-col items-stretch gap-2 sm:flex-row sm:items-start">
            <Input
              type="text"
              value={newRoleDraft}
              onChange={(e) => {
                setNewRoleDraft(e.target.value);
                setRoleError(null);
              }}
              placeholder="e.g. operations_manager"
              className="h-10 text-sm"
            />
            <Button
              type="button"
              className="h-10 w-full px-3 text-xs font-semibold btn-blue-2 sm:w-auto"
              onClick={addRole}
            >
              Add
            </Button>
          </div>
        )}
        {showAddRole && !roleError && (
          <p className="mt-1 text-xs text-ink-muted">
            New role will be set for this user and follows Admin default access.
          </p>
        )}
        {roleError && (
          <p className="mt-1 text-xs text-danger">{roleError}</p>
        )}
      </div>

      {mode === "edit" && <Label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" {...register("isActive")} className="h-4 w-4 rounded border-line-strong text-brand focus:ring-brand" />
          Account is active
        </Label>}

      <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-2 sm:flex-row sm:items-center">
        <Button variant="outline" type="button" onClick={onCancel} disabled={isSaving} className="h-10 px-4 rounded-lg border border-danger/40 text-sm font-medium text-danger hover:bg-danger-soft disabled:opacity-50">
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving} className="h-10 px-5 rounded-lg text-sm font-semibold text-white bg-brand hover:bg-brand/90 disabled:opacity-50">
          {isSaving ? "Saving…" : mode === "create" ? "Create User" : "Save Changes"}
        </Button>
      </div>
    </form>;
}
