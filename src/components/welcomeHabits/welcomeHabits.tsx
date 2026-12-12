import React from "react";

import * as S from "./welcomeHabits.styles";

interface WelcomeHabitsProps {
  title?: string;
  subtitle?: string;
  buttonText?: string;
  onNewHabitClick?: () => void;
}

export const WelcomeHabits: React.FC<WelcomeHabitsProps> = ({
  title = "Мои привычки",
  subtitle = "Небольшие действия, из которых складываются большие перемены.",
  buttonText = "+ Новая привычка",
  onNewHabitClick,
}) => {
  return (
    <S.BannerContainer aria-labelledby="habits-banner-title">
      <S.TextContent>
        <S.Title id="habits-banner-title">{title}</S.Title>
        <S.Subtitle>{subtitle}</S.Subtitle>
      </S.TextContent>

      <S.NewHabitButton type="button" onClick={onNewHabitClick}>
        {buttonText}
      </S.NewHabitButton>
    </S.BannerContainer>
  );
};

export default WelcomeHabits;
