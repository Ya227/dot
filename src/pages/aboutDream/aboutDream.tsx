import React, { useEffect, useState } from "react";

import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import * as S from "./aboutDream.styles";
import { features } from "../../brojs";
import { logAboutDreamError } from "../../features/aboutDream/aboutDreamLogger";
import { DashboardDream } from "../../features/aboutDream/boardDream";
import { CreatePlanDream } from "../../features/aboutDream/createPlanDream";
import { EditPlanDream } from "../../features/aboutDream/editPlanDream";
import { PlanChat } from "../../features/aboutDream/planChat";
import { PlanDream } from "../../features/aboutDream/planDream";
import { Resources } from "../../features/aboutDream/Resources";
import { useGetMeQuery } from "../../services/authApi";
import { useGetDreamQuery, useGetDreamsQuery } from "../../services/dreamsApi";

const TAB_TO_PARAM = {
  План: "plan",
  Доска: "board",
  Ресурсы: "resources",
  Чат: "chat",
} as const;

type TabType = keyof typeof TAB_TO_PARAM;

const tabs = (Object.keys(TAB_TO_PARAM) as TabType[]).filter((tab) => {
  const key = TAB_TO_PARAM[tab];
  return key === "plan" || features[key];
});

export const AboutDream: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: user, refetch: refetchUser, error: userError } = useGetMeQuery();
  const { data: dreams = [], error: dreamsError } = useGetDreamsQuery(undefined, {
    skip: Boolean(id),
  });
  const [resolvedId, setResolvedId] = useState(id);
  const dreamId = id || resolvedId;
  const detail = useGetDreamQuery(dreamId || "", { skip: !dreamId });
  const { error, isLoading } = detail;
  const dream = detail.isFetching || error ? detail.currentData : detail.data;

  const tabParam = searchParams.get("tab");
  const activeTab =
    tabs.find((tab) => TAB_TO_PARAM[tab] === tabParam) ?? (features.chat ? "Чат" : "План");

  const [resourcesOpenedForDreamId, setResourcesOpenedForDreamId] = useState<string | null>(
    activeTab === "Ресурсы" && dreamId ? dreamId : null,
  );
  const [boardDreamId, setBoardDreamId] = useState<string | null>(null);
  const [progressPercentage, setProgressPercentage] = useState<number>(0);
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [editPlanOpen, setEditPlanOpen] = useState(false);

  useEffect(() => {
    setCreatePlanOpen(false);
    setEditPlanOpen(false);
    if (id) setResolvedId(id);
  }, [id]);

  useEffect(() => {
    if (activeTab === "Доска" && dreamId) setBoardDreamId(dreamId);
    if (activeTab === "Ресурсы" && dreamId) {
      setResourcesOpenedForDreamId(dreamId);
    }
  }, [activeTab, dreamId]);

  useEffect(() => {
    if (!id && dreams.length > 0) {
      setResolvedId(dreams[0].id);
      const currentTab = TAB_TO_PARAM[activeTab];
      navigate(`/aboutDream/${dreams[0].id}?tab=${currentTab}`, { replace: true });
    }
  }, [id, dreams, navigate, activeTab]);

  useEffect(() => {
    if (dream) setProgressPercentage(dream.progress);
  }, [dream]);

  useEffect(() => {
    if (dreamsError) {
      logAboutDreamError(
        "Page",
        "Не удалось загрузить список мечт",
        { dreamId: id || resolvedId || null, hasRouteId: Boolean(id) },
        dreamsError,
      );
    }
  }, [dreamsError, id, resolvedId]);

  useEffect(() => {
    if (userError) {
      logAboutDreamError("Page", "Не удалось загрузить данные пользователя", {}, userError);
    }
  }, [userError]);

  useEffect(() => {
    if (error) {
      logAboutDreamError(
        "Page",
        "Не удалось загрузить мечту",
        { dreamId: dreamId || null, routeId: id || null },
        error,
      );
    }
  }, [dreamId, error, id]);

  const handleTabChange = (tab: TabType) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", TAB_TO_PARAM[tab]);
        return next;
      },
      { replace: true },
    );

    if (tab === "Ресурсы" && dreamId) {
      setResourcesOpenedForDreamId(dreamId);
    }
  };

  if (error && !dream) {
    const missing = typeof error === "object" && "status" in error && error.status === 404;
    return (
      <S.DreamPage>
        <S.BlankTab role="alert">
          <S.BlankTabTitle>
            {missing ? "Мечта не найдена" : "Не удалось загрузить мечту"}
          </S.BlankTabTitle>
          <S.BlankTabText>
            {missing ? "Возможно, мечта была удалена." : "Попробуйте обновить страницу."}
          </S.BlankTabText>
          {!missing && (
            <S.PlanActionButton type="button" onClick={() => detail.refetch()}>
              Повторить
            </S.PlanActionButton>
          )}
          <S.PlanActionButton type="button" onClick={() => navigate("/dashboard")}>
            К списку мечт
          </S.PlanActionButton>
        </S.BlankTab>
      </S.DreamPage>
    );
  }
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
            {tabs.map((tab) => (
              <S.DreamTabsBtn
                key={tab}
                onClick={() => handleTabChange(tab)}
                isActive={activeTab === tab}
              >
                {tab}
              </S.DreamTabsBtn>
            ))}
          </S.DreamTabs>
          {activeTab === "План" && dreamId && dream && !error && (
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
        {Boolean(error) && (
          <div role="alert">
            Не удалось обновить мечту.{" "}
            <button type="button" onClick={() => detail.refetch()}>
              Повторить
            </button>
          </div>
        )}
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

        {dreamId && (activeTab === "Доска" || boardDreamId === dreamId) && (
          <div
            style={{
              width: "100%",
              maxWidth: "none",
              flex: 1,
              minHeight: 0,
              display: activeTab === "Доска" ? "flex" : "none",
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

        {features.chat && dreamId && dream && (
          <PlanChat
            key={dreamId}
            dreamId={dreamId}
            dreamTitle={dream.title}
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
      {createPlanOpen && dreamId && dream && (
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
