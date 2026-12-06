import React from "react";

import { useNavigate } from "react-router-dom";

import * as S from "./dreamCard.styles";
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
        <S.Title>{title}</S.Title>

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
            <S.ChatButton
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onContinueChat?.();
              }}
            >
              Продолжить чат
            </S.ChatButton>
            <S.DeleteButton
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onDelete?.();
              }}
            >
              Удалить
            </S.DeleteButton>
          </S.CardActions>
        </S.CardFooter>
      </S.CardContent>
    </S.CardContainer>
  );
};

export default DreamCard;
