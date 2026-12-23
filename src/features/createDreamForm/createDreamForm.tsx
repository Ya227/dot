import React, { useEffect, useRef, useState } from "react";

import * as S from "./createDreamForm.styles";
import CustomCalendar from "../../components/customCalendar/customCalendar";
import CustomSelector from "../../components/customSelector/customSelector";
import {
  Dream,
  DreamStatus,
  getApiErrorMessage,
  useCreateDreamMutation,
  useUpdateDreamMutation,
} from "../../services/dreamsApi";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Не удалось прочитать файл изображения"));
      }
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("Не удалось прочитать файл изображения"));
    reader.onabort = () => reject(new Error("Чтение файла изображения прервано"));
    reader.readAsDataURL(file);
  });

export interface DreamFormData {
  title: string;
  description: string;
  deadline: string;
  image: File | null;
  dream_status: DreamStatus;
}

interface CreateDreamFormProps {
  dream?: Dream;
  onSubmit?: (data: DreamFormData) => void;
  onCancel?: () => void;
}

const getDreamStatus = (status?: string): DreamStatus =>
  status === "active" || status === "completed" ? status : "not_started";

export const CreateDreamForm: React.FC<CreateDreamFormProps> = ({ dream, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState<DreamFormData>(() => ({
    title: dream?.title ?? "",
    description: dream?.description ?? "",
    deadline: dream?.target_date?.slice(0, 10) ?? "",
    image: null,
    dream_status: getDreamStatus(dream?.dream_status),
  }));

  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(dream?.image_url ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [createDream, { isLoading: isCreating }] = useCreateDreamMutation();
  const [updateDream, { isLoading: isUpdating }] = useUpdateDreamMutation();
  const isSubmitting = isCreating || isUpdating;

  useEffect(
    () => () => {
      if (imagePreviewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    },
    [imagePreviewUrl],
  );

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = "Введите название мечты";
    }
    if (!formData.description.trim()) {
      newErrors.description = "Заполните описание мечты";
    }
    if (!formData.deadline) {
      newErrors.deadline = "Укажите планируемый дедлайн";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");
    setIsSubmitted(false);

    // Очищаем ошибку при вводе
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    setIsSubmitted(false);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFormData((prev) => ({ ...prev, image: null }));
      setImagePreviewUrl(null);
      setSubmitError("Выберите изображение в формате JPG, PNG или WebP.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setFormData((prev) => ({ ...prev, image: null }));
      setImagePreviewUrl(null);
      setSubmitError("Размер изображения не должен превышать 5 МБ.");
      e.target.value = "";
      return;
    }

    setFormData((prev) => ({ ...prev, image: file }));
    setImagePreviewUrl(URL.createObjectURL(file));
    setSubmitError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }

    setSubmitError("");
    setIsSubmitted(false);

    try {
      const imageUrl = formData.image
        ? await readFileAsDataUrl(formData.image)
        : (dream?.image_url ?? null);
      const dreamFields = {
        title: formData.title,
        description: formData.description,
        target_date: formData.deadline,
        image_url: imageUrl,
      };

      if (dream) {
        await updateDream({
          id: dream.id,
          ...dreamFields,
          dream_status: formData.dream_status,
        }).unwrap();
      } else {
        await createDream(dreamFields).unwrap();
      }

      onSubmit?.(formData);
      if (!dream) {
        setFormData({
          title: "",
          description: "",
          deadline: "",
          image: null,
          dream_status: "not_started",
        });
        setImagePreviewUrl(null);
        if (imageInputRef.current) {
          imageInputRef.current.value = "";
        }
      }
      setIsSubmitted(true);
    } catch (error) {
      console.error("Ошибка при сохранении мечты:", error);
      setSubmitError(getApiErrorMessage(error, "Не удалось сохранить мечту. Попробуйте ещё раз."));
    }
  };

  return (
    <S.FormContainer>
      <S.FormTitle>{dream ? "Редактировать мечту" : "Создать новую мечту"}</S.FormTitle>
      <S.FormSubtitle>Сформулируйте вашу цель и двигайтесь к ней шаг за шагом</S.FormSubtitle>

      <S.StyledForm onSubmit={handleSubmit}>
        {/* Загрузка фото */}
        <S.FormGroup>
          <S.Label>Обложка мечты</S.Label>
          <S.ImageUploadBox hasPreview={!!imagePreviewUrl}>
            <S.HiddenFileInput
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
            />
            {imagePreviewUrl ? (
              <S.ImagePreview src={imagePreviewUrl} alt="Preview" />
            ) : (
              <>
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <S.UploadText>
                  <strong>Нажмите, чтобы загрузить</strong> фото или перетащите его сюда
                </S.UploadText>
              </>
            )}
          </S.ImageUploadBox>
        </S.FormGroup>

        {/* Название */}
        <S.FormGroup>
          <S.Label htmlFor="title">Название мечты</S.Label>
          <S.Input
            id="title"
            name="title"
            type="text"
            placeholder="Например: Открыть уютное котокафе"
            value={formData.title}
            onChange={handleInputChange}
            hasError={!!errors.title}
          />
          {errors.title && <S.ErrorMessage>{errors.title}</S.ErrorMessage>}
        </S.FormGroup>

        <S.FormGroup>
          <S.Label htmlFor="dream_status">Статус мечты</S.Label>
          <CustomSelector
            id="dream_status"
            value={formData.dream_status}
            ariaLabel="Статус мечты"
            options={[
              { value: "not_started", label: "Не начат" },
              { value: "active", label: "Активен" },
              { value: "completed", label: "Завершен" },
            ]}
            onChange={(status) => {
              if (status === "not_started" || status === "active" || status === "completed") {
                setFormData((previous) => ({ ...previous, dream_status: status }));
              }
              setIsSubmitted(false);
            }}
          />
        </S.FormGroup>

        {/* Дедлайн */}
        <S.FormGroup>
          <S.Label htmlFor="deadline">Планируемая дата достижения</S.Label>
          <CustomCalendar
            id="deadline"
            name="deadline"
            value={formData.deadline}
            ariaLabel="Планируемая дата достижения"
            theme="purple"
            placeholder="Выберите планируемую дату"
            onChange={(deadline) => {
              setFormData((previous) => ({ ...previous, deadline }));
              setSubmitError("");
              setIsSubmitted(false);
              if (errors.deadline) {
                setErrors((previous) => ({ ...previous, deadline: "" }));
              }
            }}
            hasError={!!errors.deadline}
          />
          {errors.deadline && <S.ErrorMessage>{errors.deadline}</S.ErrorMessage>}
        </S.FormGroup>

        {/* Описание */}
        <S.FormGroup>
          <S.Label htmlFor="description">Описание и цели</S.Label>
          <S.TextArea
            id="description"
            name="description"
            placeholder="Опишите, почему эта мечта важна для вас и какие первые шаги необходимо сделать..."
            value={formData.description}
            onChange={handleInputChange}
            hasError={!!errors.description}
          />
          {errors.description && <S.ErrorMessage>{errors.description}</S.ErrorMessage>}
        </S.FormGroup>

        {submitError && <S.ErrorMessage role="alert">{submitError}</S.ErrorMessage>}
        {isSubmitted && (
          <S.UploadText role="status">
            {dream ? "Изменения сохранены!" : "Мечта успешно сохранена!"}
          </S.UploadText>
        )}
        {onCancel && (
          <S.SubmitButton type="button" disabled={isSubmitting} onClick={onCancel}>
            Отмена
          </S.SubmitButton>
        )}
        <S.SubmitButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Сохраняем..." : dream ? "Сохранить изменения" : "Создать мечту ✨"}
        </S.SubmitButton>
      </S.StyledForm>
    </S.FormContainer>
  );
};

export default CreateDreamForm;
