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

  const submit = async () => {
    if (submitting.current) return;
    const validStages = stages
      .map((stage) => ({
        ...stage,
        title: stage.title.trim(),
        tasks: stage.tasks
          .filter((task) => task.title.trim())
          .map((task) => ({ ...task, title: task.title.trim() })),
      }))
      .filter((stage) => stage.title && (originalVersions.length > 0 || stage.tasks.length > 0));

    if (!originalVersions.length && !validStages.length) {
      setError("Добавьте хотя бы одну задачу в план.");
      return;
    }

    submitting.current = true;
    setError(null);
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
      <S.Modal>
        <S.ModalTitle>{title}</S.ModalTitle>
        {stages.map((stage, stageIndex) => (
          <S.DraftStage key={stage.id || stageIndex}>
            <S.DraftStageHeader>
              <S.DraftStageNumber>Этап {stageIndex + 1}</S.DraftStageNumber>
            </S.DraftStageHeader>

            <S.DraftStageTitleInput
              disabled={saving}
              value={stage.title}
              onChange={(event) => updateStageTitle(stageIndex, event.target.value)}
              placeholder={`Название этапа ${stageIndex + 1}`}
            />

            {stage.tasks.map((task, taskIndex) => (
              <S.DraftRow key={task.id || taskIndex}>
                <S.DraftInput
                  disabled={saving}
                  value={task.title}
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
                >
                  ×
                </S.DraftRemoveButton>
              </S.DraftRow>
            ))}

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
