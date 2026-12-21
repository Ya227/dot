import React, { useState } from "react";

import * as S from "./createHabitForm.styles";
import CustomSelector from "../../components/customSelector/customSelector";
export interface HabitFormData {
  title: string;
  dreamId: string | null;
}

interface CreateHabitFormProps {
  onSubmit: (data: HabitFormData) => void;
  onCancel: () => void;
  dreams?: Array<{ id: string; title: string }>;
  isSaving?: boolean;
}

export const CreateHabitForm: React.FC<CreateHabitFormProps> = ({
  onSubmit,
  onCancel,
  dreams = [],
  isSaving = false,
}) => {
  const [title, setTitle] = useState("");
  const [dreamId, setDreamId] = useState("");
  const [titleError, setTitleError] = useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedTitle = title.trim();

    if (!normalizedTitle) {
      setTitleError("Введите название привычки");
      return;
    }
    if (isSaving) return;

    onSubmit({
      title: normalizedTitle,
      dreamId: dreamId || null,
    });
  };

  return (
    <S.ModalBackdrop
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onCancel();
        }
      }}
    >
      <S.FormContainer
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-habit-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <S.FormTitle id="create-habit-title">Создать новую привычку</S.FormTitle>
        <S.FormSubtitle>
          Добавьте привычку и при желании укажите мечту, с которой она связана.
        </S.FormSubtitle>

        <S.StyledForm onSubmit={handleSubmit}>
          <S.FormGroup>
            <S.Label htmlFor="habit-title">Название привычки</S.Label>
            <S.Input
              autoFocus
              id="habit-title"
              type="text"
              placeholder="Например: Читать 20 минут"
              maxLength={255}
              value={title}
              hasError={Boolean(titleError)}
              onChange={(event) => {
                setTitle(event.target.value);
                setTitleError("");
              }}
            />
            {titleError && <S.ErrorMessage role="alert">{titleError}</S.ErrorMessage>}
          </S.FormGroup>

          <S.FormGroup>
            <S.Label htmlFor="habit-dream">Связанная мечта (необязательно)</S.Label>
            <CustomSelector
              id="habit-dream"
              value={dreamId}
              ariaLabel="Связанная мечта"
              placeholder="Без мечты"
              options={[
                { value: "", label: "Без мечты" },
                ...dreams.map((dream) => ({ value: dream.id, label: dream.title })),
              ]}
              onChange={setDreamId}
            />
          </S.FormGroup>

          <S.FormActions>
            <S.CancelButton type="button" onClick={onCancel} disabled={isSaving}>
              Отмена
            </S.CancelButton>
            <S.SubmitButton type="submit" disabled={isSaving}>
              {isSaving ? (
                <>
                  <S.ButtonSpinner />
                  Сохранение...
                </>
              ) : (
                "Создать привычку"
              )}
            </S.SubmitButton>
          </S.FormActions>
        </S.StyledForm>
      </S.FormContainer>
    </S.ModalBackdrop>
  );
};

export default CreateHabitForm;
