import React, { useState } from "react";

import * as S from "./createHabitForm.styles";

export interface HabitFormData {
  title: string;
  dreamTitle: string;
  streakDays: number;
}

interface CreateHabitFormProps {
  onSubmit: (data: HabitFormData) => void;
  onCancel: () => void;
}

export const CreateHabitForm: React.FC<CreateHabitFormProps> = ({ onSubmit, onCancel }) => {
  const [title, setTitle] = useState("");
  const [dreamTitle, setDreamTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const [streakDays, setStreakDays] = useState("0");
  const [streakDaysError, setStreakDaysError] = useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedTitle = title.trim();
    const parsedStreakDays = Number(streakDays);

    if (!normalizedTitle) {
      setTitleError("Введите название привычки");
      return;
    }

    if (!streakDays.trim() || !Number.isSafeInteger(parsedStreakDays) || parsedStreakDays < 0) {
      setStreakDaysError("Укажите целое число дней от 0");
      return;
    }

    onSubmit({
      title: normalizedTitle,
      dreamTitle: dreamTitle.trim(),
      streakDays: parsedStreakDays,
    });
  };

  return (
    <S.ModalBackdrop
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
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
            <S.Label htmlFor="habit-streak-days">Сколько дней подряд?</S.Label>
            <S.Input
              id="habit-streak-days"
              type="number"
              min="0"
              step="1"
              placeholder="Например: 12"
              value={streakDays}
              hasError={Boolean(streakDaysError)}
              onChange={(event) => {
                setStreakDays(event.target.value);
                setStreakDaysError("");
              }}
            />
            {streakDaysError && (
              <S.ErrorMessage role="alert">{streakDaysError}</S.ErrorMessage>
            )}
          </S.FormGroup>

          <S.FormGroup>
            <S.Label htmlFor="habit-dream">Связанная мечта (необязательно)</S.Label>
            <S.Input
              id="habit-dream"
              type="text"
              placeholder="Например: Открыть котокафе"
              value={dreamTitle}
              onChange={(event) => setDreamTitle(event.target.value)}
            />
          </S.FormGroup>

          <S.FormActions>
            <S.CancelButton type="button" onClick={onCancel}>
              Отмена
            </S.CancelButton>
            <S.SubmitButton type="submit">Создать привычку</S.SubmitButton>
          </S.FormActions>
        </S.StyledForm>
      </S.FormContainer>
    </S.ModalBackdrop>
  );
};

export default CreateHabitForm;
