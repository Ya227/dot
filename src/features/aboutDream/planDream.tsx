import React, { useEffect, useRef, useState } from "react";

import { logAboutDreamError } from "./aboutDreamLogger";
import * as S from "./planDream.styles";
import { AiBadge } from "../../components/aiBadge";
import { getApiErrorMessage, PlanStage, useUpdateTaskMutation } from "../../services/dreamsApi";

interface PlanDreamProps {
  dreamId: string;
  stages: PlanStage[];
  onProgressChange: (percentage: number) => void;
}

export const PlanDream: React.FC<PlanDreamProps> = ({
  dreamId,
  stages: serverStages,
  onProgressChange,
}) => {
  const [stages, setStages] = useState(serverStages);
  const [openStages, setOpenStages] = useState<Set<string>>(
    new Set(serverStages.map((stage) => stage.id)),
  );
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);
  const pendingTaskIdRef = useRef<string | null>(null);
  const [updateTask] = useUpdateTaskMutation();

  useEffect(() => setStages(serverStages), [serverStages]);

  const allTasks = stages.flatMap((stage) => stage.tasks);
  const completedCount = allTasks.filter((task) => task.is_completed).length;
  const totalCount = allTasks.length;
  const progressPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const completedStages = stages.filter((stage) => {
    const tasks = stage.tasks;
    return tasks.length > 0 && tasks.every((task) => task.is_completed);
  }).length;

  useEffect(() => onProgressChange(progressPercentage), [progressPercentage, onProgressChange]);

  const toggleTask = async (taskId: string) => {
    if (pendingTaskIdRef.current) return;
    const stage = stages.find((item) => item.tasks.some((task) => task.id === taskId));
    if (!stage) return;
    const task = stage.tasks.find((item) => item.id === taskId);
    if (!task) return;
    const isCompleted = !task.is_completed;

    pendingTaskIdRef.current = taskId;
    setPendingTaskId(taskId);
    setTaskError(null);
    setStages((current) =>
      current.map((item) =>
        item.id === stage.id
          ? {
              ...item,
              tasks: item.tasks.map((entry) =>
                entry.id === taskId ? { ...entry, is_completed: isCompleted } : entry,
              ),
            }
          : item,
      ),
    );

    try {
      await updateTask({ id: taskId, dreamId, is_completed: isCompleted }).unwrap();
    } catch (error) {
      logAboutDreamError(
        "Plan",
        "Не удалось обновить статус задачи",
        { dreamId, taskId, requestedCompleted: isCompleted },
        error,
      );
      setStages((current) =>
        current.map((item) =>
          item.id === stage.id
            ? {
                ...item,
                tasks: item.tasks.map((entry) =>
                  entry.id === taskId ? { ...entry, is_completed: task.is_completed } : entry,
                ),
              }
            : item,
        ),
      );
      setTaskError(getApiErrorMessage(error, "Не удалось обновить задачу. Попробуйте ещё раз."));
    } finally {
      pendingTaskIdRef.current = null;
      setPendingTaskId(null);
    }
  };

  const formatDeadline = (deadline: string | null) => {
    if (!deadline) return "";
    const date = new Date(`${deadline.slice(0, 10)}T12:00:00`);
    return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" }).format(date);
  };

  return (
    <S.PlanSection>
      <S.PlanSectionHeader>
        <div>
          <S.PlanSectionSubtitle>План мечты</S.PlanSectionSubtitle>
          <S.PlanSectionTitle>Этапы и задачи</S.PlanSectionTitle>
        </div>
      </S.PlanSectionHeader>

      {stages.length > 0 && (
        <S.PlanSummary>
          <div>
            <S.SummaryLabel>Общий прогресс мечты</S.SummaryLabel>
            <S.SummaryValue>{progressPercentage}%</S.SummaryValue>
            <S.SummaryProgressTrack>
              <S.SummaryProgressFill width={progressPercentage} />
            </S.SummaryProgressTrack>
          </div>
          <S.SummaryStat>
            <S.SummaryStatValue>
              {completedStages} / {stages.length}
            </S.SummaryStatValue>
            <S.SummaryLabel>Этапов пройдено</S.SummaryLabel>
          </S.SummaryStat>
          <S.SummaryStat>
            <S.SummaryStatValue>
              {completedCount} / {totalCount}
            </S.SummaryStatValue>
            <S.SummaryLabel>Задач выполнено</S.SummaryLabel>
          </S.SummaryStat>
        </S.PlanSummary>
      )}

      {stages.length === 0 ? (
        <S.EmptyPlan>Для этой мечты пока нет плана.</S.EmptyPlan>
      ) : (
        <S.StepsContainer>
          {taskError && <S.TaskError role="alert">{taskError}</S.TaskError>}
          {stages.map((stage, stageIndex) => {
            const stageCompleted = stage.tasks.filter((task) => task.is_completed).length;
            const stageProgress = stage.tasks.length
              ? Math.round((stageCompleted / stage.tasks.length) * 100)
              : 0;
            const isOpen = openStages.has(stage.id);
            return (
              <S.StageCard key={stage.id} $open={isOpen}>
                <S.StageHeader
                  type="button"
                  onClick={() =>
                    setOpenStages((current) => {
                      const next = new Set(current);
                      if (next.has(stage.id)) {
                        next.delete(stage.id);
                      } else {
                        next.add(stage.id);
                      }
                      return next;
                    })
                  }
                >
                  <S.StageChevron $open={isOpen}>
                    <svg viewBox="0 0 24 24">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </S.StageChevron>

                  <S.StageTitle>
                    {stageIndex + 1}. {stage.title}
                  </S.StageTitle>
                  {stageProgress === 100 && <S.StageBadge $completed>Выполнено</S.StageBadge>}
                  {stage.tasks.length > 0 && <S.StageProgress>{stageProgress}%</S.StageProgress>}
                </S.StageHeader>
                {isOpen && (
                  <S.StageTasks>
                    {stage.tasks.map((task) => (
                      <S.TaskRow key={task.id}>
                        <S.TaskCheckbox
                          type="checkbox"
                          checked={task.is_completed}
                          disabled={pendingTaskId !== null}
                          onChange={() => void toggleTask(task.id)}
                        />
                        <S.TaskTitle $completed={task.is_completed}>
                          {task.title}
                          {task.is_ai_generated && <AiBadge>ИИ</AiBadge>}
                        </S.TaskTitle>
                        <S.TaskDeadline>{formatDeadline(task.deadline)}</S.TaskDeadline>
                      </S.TaskRow>
                    ))}
                  </S.StageTasks>
                )}
              </S.StageCard>
            );
          })}
        </S.StepsContainer>
      )}
    </S.PlanSection>
  );
};

export default PlanDream;
