import React, { useRef, useState } from "react";

import { logAboutDreamError } from "./aboutDreamLogger";
import * as S from "./planDream.styles";
import CustomCalendar from "../../components/customCalendar/customCalendar";
import {
  getApiErrorMessage,
  PlanDraftStage,
  PlanRowVersion,
  useSaveManualPlanMutation,
} from "../../services/dreamsApi";

interface PlanFormModalProps {
  title: string;
  submitLabel: string;
  initialStages: PlanDraftStage[];
  dreamId: string;
  baseline?: PlanRowVersion[];
  onClose: () => void;
}

const stageError = (stage: PlanDraftStage) => {
  if (!stage.title.trim()) return "Название этапа не может быть пустым.";
  if (!stage.tasks.length) return "Добавьте в этап хотя бы одну задачу.";
  if (stage.tasks.some((task) => !task.title.trim())) {
    return "Название задачи не может быть пустым. Заполните его или удалите задачу кнопкой ×.";
  }
  return null;
};

export const PlanFormModal: React.FC<PlanFormModalProps> = ({
  title,
  submitLabel,
  initialStages,
  dreamId,
  baseline,
  onClose,
}) => {
  const [stages, setStages] = useState<PlanDraftStage[]>(initialStages);
  const [originalVersions] = useState(baseline ?? []);
  const [error, setError] = useState<string | null>(null);
  const [savePlan, { isLoading: saving }] = useSaveManualPlanMutation();
  const submitting = useRef(false);
  const modal = useRef<HTMLDivElement>(null);
  const [showErrors, setShowErrors] = useState(false);

  const errors = stages.map(stageError);

  const removeStage = (index: number) => {
    const stage = stages[index];
    if (
      (stage.id || stage.tasks.some((task) => task.title.trim() || task.deadline)) &&
      !window.confirm("Удалить этап вместе со всеми его задачами?")
    ) {
      return;
    }
    setStages((current) => current.filter((_, position) => position !== index));
  };

  const submit = async () => {
    if (submitting.current) return;
    setError(null);
    setShowErrors(true);
    if (!stages.length) {
      setError("Добавьте хотя бы один этап в план.");
      return;
    }
    if (errors.some(Boolean)) {
      modal.current?.querySelector<HTMLInputElement>("input[data-empty='true']")?.focus();
      return;
    }

    const validStages = stages.map((stage) => ({
      ...stage,
      title: stage.title.trim(),
      tasks: stage.tasks.map((task) => ({ ...task, title: task.title.trim() })),
    }));

    submitting.current = true;
    try {
      await savePlan({ dreamId, stages: validStages, baseline: originalVersions }).unwrap();
      onClose();
    } catch (error) {
      logAboutDreamError(
        "PlanForm",
        "Не удалось сохранить план",
        {
          dreamId,
          stageCount: validStages.length,
          taskCount: validStages.reduce((count, stage) => count + stage.tasks.length, 0),
        },
        error,
      );
      setError(getApiErrorMessage(error, "Не удалось сохранить план. Попробуйте ещё раз."));
    } finally {
      submitting.current = false;
    }
  };

  const updateStageTitle = (stageIndex: number, stageTitle: string) => {
    setStages((current) =>
      current.map((stage, index) =>
        index === stageIndex ? { ...stage, title: stageTitle } : stage,
      ),
    );
  };

  const updateTask = (
    stageIndex: number,
    taskIndex: number,
    field: "title" | "deadline",
    value: string,
  ) => {
    setStages((current) =>
      current.map((stage, index) =>
        index === stageIndex
          ? {
              ...stage,
              tasks: stage.tasks.map((task, taskPosition) =>
                taskPosition === taskIndex ? { ...task, [field]: value } : task,
              ),
            }
          : stage,
      ),
    );
  };

  return (
    <S.ModalOverlay
      onMouseDown={(event) => {
        if (!submitting.current && event.target === event.currentTarget) onClose();
      }}
    >
      <S.Modal ref={modal} role="dialog" aria-modal="true" aria-label={title}>
        <S.ModalTitle>{title}</S.ModalTitle>
        {stages.map((stage, stageIndex) => (
          <S.DraftStage key={stage.id || stageIndex}>
            <S.DraftStageHeader>
              <S.DraftStageNumber>Этап {stageIndex + 1}</S.DraftStageNumber>
              {stages.length > 1 && (
                <S.DraftRemoveButton
                  type="button"
                  disabled={saving}
                  title="Удалить этап"
                  aria-label={`Удалить этап ${stageIndex + 1}`}
                  onClick={() => removeStage(stageIndex)}
                >
                  ×
                </S.DraftRemoveButton>
              )}
            </S.DraftStageHeader>

            <S.DraftStageTitleInput
              aria-label={`Название этапа ${stageIndex + 1}`}
              disabled={saving}
              value={stage.title}
              maxLength={255}
              data-empty={!stage.title.trim() || !stage.tasks.length}
              aria-invalid={showErrors && !stage.title.trim()}
              onChange={(event) => updateStageTitle(stageIndex, event.target.value)}
              placeholder={`Название этапа ${stageIndex + 1}`}
            />

            {stage.tasks.map((task, taskIndex) => (
              <S.DraftRow key={task.id || taskIndex}>
                <S.DraftInput
                  aria-label={`Задача ${taskIndex + 1} этапа ${stageIndex + 1}`}
                  disabled={saving}
                  value={task.title}
                  maxLength={255}
                  data-empty={!task.title.trim()}
                  aria-invalid={showErrors && !task.title.trim()}
                  onChange={(event) =>
                    updateTask(stageIndex, taskIndex, "title", event.target.value)
                  }
                  placeholder="Название пункта"
                />
                <CustomCalendar
                  theme="light"
                  ariaLabel="Дата выполнения пункта"
                  disabled={saving}
                  value={task.deadline}
                  placeholder="Дата"
                  onChange={(deadline) => updateTask(stageIndex, taskIndex, "deadline", deadline)}
                />
                <S.DraftRemoveButton
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    setStages((current) =>
                      current.map((item, index) =>
                        index === stageIndex
                          ? { ...item, tasks: item.tasks.filter((_, idx) => idx !== taskIndex) }
                          : item,
                      ),
                    )
                  }
                  title="Удалить пункт"
                  aria-label={`Удалить задачу ${taskIndex + 1} этапа ${stageIndex + 1}`}
                >
                  ×
                </S.DraftRemoveButton>
              </S.DraftRow>
            ))}

            {showErrors && errors[stageIndex] && (
              <S.TaskError role="alert">
                Этап {stageIndex + 1}. {errors[stageIndex]}
              </S.TaskError>
            )}

            <S.DraftButton
              type="button"
              disabled={saving}
              onClick={() =>
                setStages((current) =>
                  current.map((item, index) =>
                    index === stageIndex
                      ? {
                          ...item,
                          tasks: [
                            ...item.tasks,
                            { title: "", deadline: "", is_ai_generated: false },
                          ],
                        }
                      : item,
                  ),
                )
              }
            >
              + Добавить пункт
            </S.DraftButton>
          </S.DraftStage>
        ))}

        <S.DraftButton
          type="button"
          disabled={saving}
          onClick={() =>
            setStages((current) => [
              ...current,
              {
                title: `Этап ${current.length + 1}`,
                tasks: [{ title: "", deadline: "", is_ai_generated: false }],
              },
            ])
          }
        >
          + Добавить этап
        </S.DraftButton>

        {error && <S.TaskError role="alert">{error}</S.TaskError>}
        <S.ModalActions>
          <S.DraftButton type="button" onClick={onClose} disabled={saving}>
            Отмена
          </S.DraftButton>
          <S.DraftButton type="button" onClick={() => void submit()} disabled={saving}>
            {saving ? "Сохранение..." : submitLabel}
          </S.DraftButton>
        </S.ModalActions>
      </S.Modal>
    </S.ModalOverlay>
  );
};
