import React, { useState } from "react";

import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { useNavigate } from "react-router-dom";

import im1 from "../../public/default.jpg";
import { features } from "../brojs";
import { WelcomeBanner } from "../components/welcomeBanner/welcomeBanner";
import { CreateDreamForm } from "../features/createDreamForm/createDreamForm";
import { DreamCard } from "../features/dreamCard/dreamCard";
import { StreakCard } from "../features/streakCard/streakCard";
import { WeekProgress } from "../features/weekProgress/weekProgress";
import { useGetMeQuery } from "../services/authApi";
import {
  Dream,
  getApiErrorMessage,
  useDeleteDreamMutation,
  useGetDreamsQuery,
} from "../services/dreamsApi";

const PageContainer = styled.div`
  max-width: 1280px;
  margin: 0 auto;
  padding: var(--page-spacing) var(--page-gutter);
`;

const CardsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
  gap: clamp(14px, 2vw, 24px);
`;

const DashboardLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) ${features.habits ? "minmax(300px, 360px)" : ""};
  gap: 32px;

  @media (max-width: 1024px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Sidebar = styled.aside`
  display: flex;
  flex-direction: column;
  gap: 24px;

  @media (min-width: 701px) and (max-width: 1024px) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
`;

const GridMessage = styled.p`
  grid-column: 1 / -1;
  color: var(--muted);
`;

const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--page-gutter);
  overflow-y: auto;
  background: rgba(17, 24, 39, 0.65);
`;

const ModalDialog = styled.div`
  position: relative;
  width: min(640px, 100%);
  margin: auto;
`;

const ModalCloseButton = styled.button`
  position: absolute;
  z-index: 1;
  top: 12px;
  right: 12px;
  padding: 8px 12px;
  border: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  cursor: pointer;
`;

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

const ConfirmBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--page-gutter);
  background: rgba(17, 24, 39, 0.48);
  backdrop-filter: blur(2px);
`;

const ConfirmDialog = styled.div`
  width: min(480px, 100%);
  padding: 28px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: var(--page);
  box-shadow: 0 20px 50px rgba(91, 33, 182, 0.22);
`;

const ConfirmTitle = styled.h2`
  margin: 0 0 10px;
  color: var(--ink);
  font-size: 1.12rem;
  font-weight: 700;
`;

const ConfirmText = styled.p`
  margin: 0 0 24px;
  color: var(--body);
  line-height: 1.5;
`;

const ConfirmActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
`;

const ConfirmCancelButton = styled.button`
  padding: 10px 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--page);
  color: var(--ink);
  font-weight: 600;
  cursor: pointer;
`;

const ConfirmDeleteButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 96px;
  padding: 10px 16px;
  border: none;
  border-radius: 10px;
  background: var(--purple);
  color: #ffffff;
  font-weight: 700;
  cursor: pointer;

  &:disabled {
    cursor: wait;
    opacity: 0.75;
  }
`;

const ConfirmSpinner = styled.span`
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.55);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: ${spin} 0.7s linear infinite;
`;

const formatTargetDate = (targetDate: string | null): string => {
  if (!targetDate) {
    return "Дата не указана";
  }

  const [year, month, day] = targetDate.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return "Дата не указана";
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

function Dashboard() {
  const navigate = useNavigate();
  const { data: user } = useGetMeQuery(undefined, { refetchOnMountOrArgChange: true });
  const { data: dreams = [], isLoading, error } = useGetDreamsQuery();
  const loadError = getApiErrorMessage(error, "Не удалось загрузить список мечт");
  const username = user?.first_name?.trim() || user?.email.split("@")[0] || "пользователь";
  const [deleteDream] = useDeleteDreamMutation();
  const [editingDream, setEditingDream] = useState<Dream | null>(null);
  const [dreamToDelete, setDreamToDelete] = useState<Dream | null>(null);
  const [deletingDreamId, setDeletingDreamId] = useState("");
  const [actionError, setActionError] = useState("");

  const confirmDeleteDream = async () => {
    if (!dreamToDelete) return;
    const dream = dreamToDelete;
    setActionError("");
    setDeletingDreamId(dream.id);
    try {
      await deleteDream(dream.id).unwrap();
      setDreamToDelete(null);
    } catch (deleteError) {
      setActionError(getApiErrorMessage(deleteError, "Не удалось удалить мечту"));
    } finally {
      setDeletingDreamId("");
    }
  };

  return (
    <PageContainer>
      <WelcomeBanner
        username={username}
        activeDreamsCount={dreams.length}
        onNewDreamClick={() => navigate("/dreamform")}
      />

      <DashboardLayout>
        <div>
          <CardsGrid>
            {actionError && <GridMessage role="alert">{actionError}</GridMessage>}
            {isLoading ? (
              <GridMessage role="status">Загружаем мечты...</GridMessage>
            ) : error ? (
              <GridMessage role="alert">{loadError}</GridMessage>
            ) : dreams.length === 0 ? (
              <GridMessage>Пока нет мечт. Создайте первую!</GridMessage>
            ) : (
              dreams.map((dream) => (
                <DreamCard
                  key={dream.id}
                  dreamId={dream.id}
                  imageSrc={dream.image_url || im1}
                  title={dream.title}
                  progress={dream.progress}
                  targetDate={formatTargetDate(dream.target_date)}
                  status={dream.dream_status}
                  onContinueChat={() => navigate(`/aboutDream/${dream.id}`)}
                  onEdit={() => setEditingDream(dream)}
                  onDelete={() => setDreamToDelete(dream)}
                  isDeleting={deletingDreamId === dream.id}
                />
              ))
            )}
          </CardsGrid>
        </div>

        {features.habits && (
          <Sidebar>
            <StreakCard />
            <WeekProgress />
          </Sidebar>
        )}
      </DashboardLayout>

      {editingDream && (
        <ModalBackdrop
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setEditingDream(null);
            }
          }}
        >
          <ModalDialog role="dialog" aria-modal="true" aria-label="Редактирование мечты">
            <ModalCloseButton
              type="button"
              aria-label="Закрыть"
              onClick={() => setEditingDream(null)}
            >
              Закрыть
            </ModalCloseButton>
            <CreateDreamForm
              key={editingDream.id}
              dream={editingDream}
              onSubmit={() => setEditingDream(null)}
              onCancel={() => setEditingDream(null)}
            />
          </ModalDialog>
        </ModalBackdrop>
      )}
      {dreamToDelete && (
        <ConfirmBackdrop
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              deletingDreamId === ""
            ) {
              setDreamToDelete(null);
            }
          }}
        >
          <ConfirmDialog role="alertdialog" aria-modal="true" aria-labelledby="delete-dream-title">
            <ConfirmTitle id="delete-dream-title">dot уточняет</ConfirmTitle>
            <ConfirmText>Хотите удалить мечту «{dreamToDelete.title}»?</ConfirmText>
            <ConfirmActions>
              <ConfirmCancelButton
                type="button"
                disabled={Boolean(deletingDreamId)}
                onClick={() => setDreamToDelete(null)}
              >
                Нет
              </ConfirmCancelButton>
              <ConfirmDeleteButton
                type="button"
                disabled={Boolean(deletingDreamId)}
                onClick={() => void confirmDeleteDream()}
              >
                {deletingDreamId ? (
                  <>
                    <ConfirmSpinner />
                    Удаление...
                  </>
                ) : (
                  "Да"
                )}
              </ConfirmDeleteButton>
            </ConfirmActions>
          </ConfirmDialog>
        </ConfirmBackdrop>
      )}
    </PageContainer>
  );
}

export default Dashboard;
