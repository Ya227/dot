import React from "react";

import { useNavigate } from "react-router-dom";

import * as S from "./dreamCard.styles";
import { features } from "../../brojs";
import { DreamStatus } from "../../services/dreamsApi";

export interface DreamCardProps {
  dreamId: string;
  imageSrc: string;
  title: string;
  progress: number;
  targetDate: string;
  status: DreamStatus;
  onContinueChat?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  isDeleting?: boolean;
}

const getStatusLabel = (status: DreamStatus): string => {
  switch (status) {
    case "active":
      return "Активен";
    case "completed":
      return "Завершен";
    default:
      return "Не начат";
  }
};

export const DreamCard: React.FC<DreamCardProps> = ({
  dreamId,
  imageSrc,
  title,
  progress,
  targetDate,
  status,
  onContinueChat,
  onEdit,
  onDelete,
  isDeleting = false,
}) => {
  const navigate = useNavigate();

  const handleCardClick = () => {
    navigate(`/aboutDream/${dreamId}`);
  };
  return (
    <S.CardContainer onClick={handleCardClick} style={{ cursor: "pointer" }}>
      <S.ImageWrapper>
        <S.CardImage src={imageSrc} alt={title} />
        <S.DreamStatusBadge status={status}>{getStatusLabel(status)}</S.DreamStatusBadge>
      </S.ImageWrapper>

      <S.CardContent>
        <S.Title>
          <S.OpenDream
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleCardClick();
            }}
          >
            {title}
          </S.OpenDream>
        </S.Title>

        <S.ProgressSection>
          <S.ProgressHeader>
            <S.ProgressLabel>Прогресс</S.ProgressLabel>
            <S.ProgressValue>{progress}%</S.ProgressValue>
          </S.ProgressHeader>

          <S.ProgressBarTrack>
            <S.ProgressBarFill progress={progress} />
          </S.ProgressBarTrack>
        </S.ProgressSection>

        <S.CardFooter>
          <S.DateWrapper>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>{targetDate}</span>
          </S.DateWrapper>

          <S.CardActions>
            <S.EditButton
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onEdit?.();
              }}
            >
              Редактировать
            </S.EditButton>
            {features.chat && (
              <S.ChatButton
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onContinueChat?.();
                }}
              >
                Продолжить чат
              </S.ChatButton>
            )}
            <S.DeleteButton
              type="button"
              disabled={isDeleting}
              title={`Удалить мечту «${title}»`}
              aria-label={`Удалить мечту «${title}»`}
              onClick={(event) => {
                event.stopPropagation();
                onDelete?.();
              }}
            >
              {isDeleting ? (
                <S.DeleteSpinner />
              ) : (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M9 6V3h6v3" />
                </svg>
              )}
            </S.DeleteButton>
          </S.CardActions>
        </S.CardFooter>
      </S.CardContent>
    </S.CardContainer>
  );
};

export default DreamCard;
