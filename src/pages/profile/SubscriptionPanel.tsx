import React from "react";

import { Section, SubscriptionGrid } from "./ProfilePage.styles";
import * as S from "./SubscriptionPanel.styles";
import { features } from "../../brojs";

import type { User } from "../../services/authApi";

interface PlanCardProps {
  name: string;
  description: string;
  current: boolean;
  children: React.ReactNode;
}

function PlanCard({ name, description, current, children }: PlanCardProps) {
  return (
    <S.Card $current={current}>
      <S.Badge $current={current}>
        {current ? "Активен" : name === "Pro" ? "Скоро" : "Free"}
      </S.Badge>
      <h4>{name}</h4>
      <S.Description>{description}</S.Description>
      <ul>{children}</ul>
      <S.PlanButton type="button" disabled>
        {current ? "Текущий план" : name === "Pro" ? "Скоро" : "Бесплатный тариф"}
      </S.PlanButton>
    </S.Card>
  );
}

export function SubscriptionPanel({ me }: { me: User }) {
  const pro = me.subscription_status === "pro";
  return (
    <Section>
      <h3>Тарифы и подписка</h3>
      <p>
        Выберите, как вы хотите использовать Dot. Начните бесплатно — первая мечта с ИИ уже
        доступна.
      </p>
      <S.Highlight>
        <span aria-hidden="true">✨</span>
        <div>
          <strong>Первая мечта с ИИ — бесплатно</strong>
          <S.Description>
            Попробуйте, как ИИ помогает строить шаги к мечте. Дальше — по подписке.
          </S.Description>
        </div>
      </S.Highlight>
      <SubscriptionGrid>
        <PlanCard
          name="Free"
          current={!pro}
          description={pro ? "Бесплатный тариф" : "Текущий план"}
        >
          {features.chat && <li>✅ ИИ-чат для одной мечты</li>}
          <li>✅ Неограниченное число мечт вручную</li>
          {features.habits && <li>✅ Базовые привычки</li>}
        </PlanCard>
        <PlanCard name="Pro" current={pro} description="Для серьёзных целей">
          <li>✨ Безлимитные мечты с ИИ</li>
          <li>📊 Расширенная аналитика</li>
          <li>💬 Приоритетная поддержка</li>
        </PlanCard>
      </SubscriptionGrid>
      <S.Note>
        🔒 Сейчас подписка недоступна. Мы работаем над этим — скоро всё будет!
        <small>Оплата пока не подключена</small>
      </S.Note>
    </Section>
  );
}
