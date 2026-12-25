import React, { useState, useEffect, useId } from "react";

import { Feedback, FormFeedback } from "./FormFeedback";
import * as S from "./ProfilePage.styles";
import { getApiErrorMessage } from "../../services/apiError";
import { useUpdateProfileMutation, User } from "../../services/authApi";

export function useNameForm(me: User | undefined, refetch: () => void) {
  const [updateProfile, { isLoading: savingProfile }] = useUpdateProfileMutation();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nameFeedback, setNameFeedback] = useState<Feedback>(null);
  useEffect(() => {
    if (me) {
      setFirstName(me.first_name ?? "");
      setLastName(me.last_name ?? "");
    }
  }, [me?.first_name, me?.last_name]);

  const hasNameChanges =
    !!me &&
    (firstName.trim() !== (me.first_name ?? "").trim() ||
      lastName.trim() !== (me.last_name ?? "").trim());
  const handleSaveProfile = async () => {
    setNameFeedback(null);
    if (!firstName.trim() && !lastName.trim()) {
      setNameFeedback({ type: "error", text: "Укажите хотя бы имя или фамилию" });
      return;
    }
    try {
      await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      }).unwrap();
      setNameFeedback({ type: "success", text: "Имя сохранено" });
      refetch();
    } catch (err) {
      setNameFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Не удалось сохранить имя"),
      });
    }
  };

  const handleCancelName = () => {
    setFirstName(me?.first_name ?? "");
    setLastName(me?.last_name ?? "");
    setNameFeedback(null);
  };

  return {
    firstName,
    setFirstName,
    lastName,
    setLastName,
    nameFeedback,
    handleSaveProfile,
    savingProfile,
    hasNameChanges,
    handleCancelName,
  };
}
export function NameForm({
  firstName,
  setFirstName,
  lastName,
  setLastName,
  nameFeedback,
  handleSaveProfile,
  savingProfile,
  hasNameChanges,
  handleCancelName,
}: ReturnType<typeof useNameForm>) {
  const firstNameId = useId();
  const lastNameId = useId();

  return (
    <S.Section>
      <h3>Личные данные</h3>
      <p>Обновите, как отображаются ваше имя и почта.</p>

      <S.FormRow>
        <S.InputGroup>
          <label htmlFor={firstNameId}>Имя</label>
          <input
            type="text"
            id={firstNameId}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            autoComplete="given-name"
          />
        </S.InputGroup>
        <S.InputGroup>
          <label htmlFor={lastNameId}>Фамилия</label>
          <input
            type="text"
            id={lastNameId}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            autoComplete="family-name"
          />
        </S.InputGroup>
      </S.FormRow>

      <FormFeedback feedback={nameFeedback} />

      <S.Actions>
        <S.SaveButton
          type="button"
          onClick={handleSaveProfile}
          disabled={savingProfile || !hasNameChanges}
        >
          {savingProfile ? "Сохранение…" : "Сохранить имя"}
        </S.SaveButton>
        {hasNameChanges && (
          <S.CancelButton type="button" onClick={handleCancelName}>
            Отмена
          </S.CancelButton>
        )}
      </S.Actions>
    </S.Section>
  );
}
