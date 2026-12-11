import React, { useEffect, useState } from "react";

import { useNavigate, useParams } from "react-router-dom";

import * as S from "./aboutDream.styles";
import { DashboardDream } from "../../features/aboutDream/boardDream";
import { CreatePlanDream } from "../../features/aboutDream/createPlanDream";
import { EditPlanDream } from "../../features/aboutDream/editPlanDream";
import { PlanChat } from "../../features/aboutDream/planChat";
import { PlanDream } from "../../features/aboutDream/planDream";
import { Resources } from "../../features/aboutDream/Resources";
import { useGetMeQuery } from "../../services/authApi";
import { useGetDreamQuery, useGetDreamsQuery } from "../../services/dreamsApi";

type TabType = "План" | "Доска" | "Ресурсы" | "Чат";

export const AboutDream: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: user, refetch: refetchUser } = useGetMeQuery();
  const { data: dreams = [] } = useGetDreamsQuery(undefined, { skip: Boolean(id) });
  const [resolvedId, setResolvedId] = useState(id);
  const dreamId = id || resolvedId;
  const { data: dream, isLoading, error } = useGetDreamQuery(dreamId || "", { skip: !dreamId });
  const [activeTab, setActiveTab] = useState<TabType>("Чат");
  const [resourcesOpenedForDreamId, setResourcesOpenedForDreamId] = useState<string | null>(null);
  const [progressPercentage, setProgressPercentage] = useState<number>(0);
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [editPlanOpen, setEditPlanOpen] = useState(false);

  useEffect(() => {
    if (id) setResolvedId(id);
  }, [id]);

  useEffect(() => {
    setActiveTab("Чат");
  }, [dreamId]);

  useEffect(() => {
    if (!id && dreams.length > 0) {
      setResolvedId(dreams[0].id);
      navigate(`/aboutDream/${dreams[0].id}`, { replace: true });
    }
  }, [id, dreams, navigate]);

  useEffect(() => {
    if (dream) setProgressPercentage(dream.progress);
  }, [dream]);

  return (
    <S.DreamPage>
      <S.DreamHeader>
        <S.DreamHeaderContainer>
          <S.DreamHeaderInfo>
            <S.DreamHeaderSubtitle>Ваша мечта</S.DreamHeaderSubtitle>
            <S.DreamHeaderTitle>{dream?.title || "Загрузка мечты..."}</S.DreamHeaderTitle>
            {dream?.description && (
              <S.DreamHeaderDescription>{dream.description}</S.DreamHeaderDescription>
            )}
          </S.DreamHeaderInfo>

          <S.DreamHeaderProgressBlock>
            <S.DreamHeaderBarBg>
              <S.DreamHeaderBarFill width={`${progressPercentage}%`} />
            </S.DreamHeaderBarBg>
            <S.DreamHeaderProgressText>
              <S.DreamHeaderPercentage>{progressPercentage}%</S.DreamHeaderPercentage>
              <S.DreamHeaderLabel>Общий прогресс</S.DreamHeaderLabel>
            </S.DreamHeaderProgressText>
          </S.DreamHeaderProgressBlock>
        </S.DreamHeaderContainer>

        <S.DreamHeaderNavWrapper>
          <S.DreamTabs>
            {(["План", "Доска", "Ресурсы", "Чат"] as const).map((tab) => (
              <S.DreamTabsBtn
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  if (tab === "Ресурсы" && dreamId) {
                    setResourcesOpenedForDreamId(dreamId);
                  }
                }}
                isActive={activeTab === tab}
              >
                {tab}
              </S.DreamTabsBtn>
            ))}
          </S.DreamTabs>
          {activeTab === "План" && dreamId && (
            <S.PlanActionButton
              type="button"
              onClick={() =>
                dream?.stages.length ? setEditPlanOpen(true) : setCreatePlanOpen(true)
              }
            >
              {dream?.stages.length ? "Изменить план" : "Создать план"}
            </S.PlanActionButton>
          )}
        </S.DreamHeaderNavWrapper>
      </S.DreamHeader>

      <S.DreamContent>
        {activeTab === "План" && dreamId && dream && (
          <PlanDream
            dreamId={dreamId}
            stages={dream.stages}
            onProgressChange={setProgressPercentage}
          />
        )}
        {activeTab === "План" && (isLoading || (!dream && !error)) && (
          <S.BlankTab>
            <S.BlankTabText>Загружаем план мечты...</S.BlankTabText>
          </S.BlankTab>
        )}

        {activeTab === "Доска" && (
          <div
            style={{
              width: "100%",
              maxWidth: "none",
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <DashboardDream key={dreamId} dreamId={dreamId || ""} />
          </div>
        )}

        {dreamId && resourcesOpenedForDreamId === dreamId && (
          <Resources dreamTitle={dream?.title || ""} visible={activeTab === "Ресурсы"} />
        )}

        {activeTab === "Чат" && !dream && (isLoading || !error) && (
          <S.BlankTab>
            <S.BlankTabText>Загружаем чат мечты...</S.BlankTabText>
          </S.BlankTab>
        )}
        {activeTab === "Чат" && Boolean(error) && (
          <S.BlankTab role="alert">
            <S.BlankTabTitle>Не удалось загрузить мечту</S.BlankTabTitle>
            <S.BlankTabText>Попробуйте обновить страницу.</S.BlankTabText>
          </S.BlankTab>
        )}
        {dreamId && dream && (
          <PlanChat
            key={dreamId}
            dreamId={dreamId}
            dreamTitle={dream.title}
            hasSavedPlan={dream.stages.length > 0}
            aiLocked={
              user?.subscription_status !== "pro" &&
              Boolean(user?.free_ai_dream_id && user.free_ai_dream_id !== dreamId)
            }
            onAiAccessChange={() => {
              void refetchUser();
            }}
            visible={activeTab === "Чат"}
          />
        )}
      </S.DreamContent>
      {createPlanOpen && dreamId && (
        <CreatePlanDream dreamId={dreamId} onClose={() => setCreatePlanOpen(false)} />
      )}
      {editPlanOpen && dreamId && dream && (
        <EditPlanDream
          dreamId={dreamId}
          stages={dream.stages}
          onClose={() => setEditPlanOpen(false)}
        />
      )}
    </S.DreamPage>
  );
};

export default AboutDream;
