import React, { useRef, useState } from "react";

import * as S from "./ProfilePage.styles";
import { getApiErrorMessage } from "../../services/apiError";
import { User, useUpdateProfileMutation } from "../../services/authApi";
import { ALLOWED_IMAGE_TYPES, compressPhoto, MAX_IMAGE_SIZE_BYTES } from "../../services/images";

const CameraIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);

const SparklesIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
  </svg>
);

interface ProfileCardProps {
  me: User;
  firstName: string;
  lastName: string;
  refetch: () => void;
}
export function ProfileCard({ me, firstName, lastName, refetch }: ProfileCardProps) {
  const [updateProfile] = useUpdateProfileMutation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string>("");
  const handleAvatarFile = async (file: File | null) => {
    if (!file) return;
    setAvatarError("");

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setAvatarError("Допустимы только JPEG, PNG или WebP");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setAvatarError("Файл больше 5 МБ");
      return;
    }

    setAvatarUploading(true);
    try {
      const dataUrl = await compressPhoto(file, 512, 200_000, "image/webp");
      await updateProfile({ avatar_url: dataUrl }).unwrap();
      refetch();
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : getApiErrorMessage(err, "Не удалось обновить аватар"),
      );
    } finally {
      setAvatarUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const initials = `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "??";
  const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Без имени";

  return (
    <S.ProfileCard>
      <S.AvatarWrapper>
        {me.avatar_url ? (
          <img src={me.avatar_url} alt={`Аватар ${fullName}`} />
        ) : (
          <div className="avatar" aria-hidden="true">
            {initials}
          </div>
        )}

        <button
          type="button"
          className="edit-icon"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Изменить аватар"
          disabled={avatarUploading}
        >
          <CameraIcon />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => handleAvatarFile(e.target.files?.[0] ?? null)}
          hidden
        />
      </S.AvatarWrapper>

      <S.ProfileName>{fullName}</S.ProfileName>
      <S.ProfileEmail>{me.email}</S.ProfileEmail>

      <S.ChangePhotoBtn
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={avatarUploading}
      >
        {avatarUploading ? "Загрузка…" : "Изменить фото"}
      </S.ChangePhotoBtn>

      {avatarError && (
        <div role="alert" style={{ color: "#ef4444", fontSize: 13, marginTop: 8 }}>
          {avatarError}
        </div>
      )}

      <S.Divider />

      <S.DreamingSince>
        <SparklesIcon />
        <div>
          <strong>
            В Dot с{" "}
            {me.created_at
              ? new Date(me.created_at).toLocaleDateString("ru-RU", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : "недавно"}
          </strong>
        </div>
      </S.DreamingSince>
    </S.ProfileCard>
  );
}
