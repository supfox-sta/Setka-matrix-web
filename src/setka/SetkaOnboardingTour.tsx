/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useCallback, useEffect, useState } from "react";

const ONBOARDING_STORAGE_KEY = "setka.onboarding.done";

interface TourStep {
    selector?: string;
    title: string;
    description: string;
    emoji: string;
}

const TOUR_STEPS: TourStep[] = [
    {
        selector: ".mx_SetkaUserMenu_trigger",
        emoji: "👤",
        title: "Профиль и настройки",
        description: "Нажмите на аватарку, чтобы открыть профиль, настроить фон, статус и параметры Сетки.",
    },
    {
        selector: ".mx_SpacePanel",
        emoji: "🧭",
        title: "Пространства и разделы",
        description: "Слева находятся ваши пространства, чаты, видеокомнаты и кнопка быстрого сворачивания панели.",
    },
    {
        selector: ".mx_RoomSearch, .mx_LeftPanel_container",
        emoji: "🔎",
        title: "Быстрый поиск (Ctrl + K)",
        description: "Мгновенно находите людей, каналы и сообщения с любого экрана.",
    },
    {
        selector: ".mx_RoomHeader",
        emoji: "📌",
        title: "Заголовок чата и информация",
        description: "Нажмите на название сверху, чтобы открыть участников, медиа, файлы и сменить обои комнаты.",
    },
    {
        selector: ".mx_MessageComposer_wrapper",
        emoji: "🎙️",
        title: "Текст, ГС, кружки и файлы",
        description: "Внизу справа можно отправлять файлы (скрепка), записывать голосовые или видеокружки и отвечать на сообщения.",
    },
    {
        selector: ".mx_ScrollPanel",
        emoji: "💬",
        title: "Действия с сообщениями",
        description: "Наведите на любое сообщение, чтобы поставить реакцию, ответить, переслать или отредактировать.",
    },
    {
        emoji: "🎨",
        title: "Обои и оформление",
        description: "В Настройках → Оформление можно создавать свои узоры, менять стекло и включать новогоднюю тему ❄️.",
    },
];

export function startSetkaOnboardingTour(): void {
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent("setka-start-onboarding"));
}

const SetkaOnboardingTour: React.FC = () => {
    const [active, setActive] = useState<boolean>(() => localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "1");
    const [stepIndex, setStepIndex] = useState(0);
    const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

    const step = TOUR_STEPS[stepIndex];

    const measure = useCallback(() => {
        if (!active || !step?.selector) {
            setTargetRect(null);
            return;
        }
        const el = document.querySelector(step.selector) as HTMLElement | null;
        if (!el) {
            setTargetRect(null);
            return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
            setTargetRect(null);
            return;
        }
        setTargetRect(rect);
    }, [active, step]);

    useEffect(() => {
        const onStart = (): void => {
            setStepIndex(0);
            setActive(true);
        };
        window.addEventListener("setka-start-onboarding", onStart);
        return () => window.removeEventListener("setka-start-onboarding", onStart);
    }, []);

    useEffect(() => {
        if (!active) return;
        const timer = window.setTimeout(measure, 120);
        window.addEventListener("resize", measure);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("resize", measure);
        };
    }, [active, measure]);

    const finish = useCallback(() => {
        localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
        setActive(false);
    }, []);

    const next = useCallback(() => {
        if (stepIndex + 1 >= TOUR_STEPS.length) {
            finish();
        } else {
            setStepIndex((i) => i + 1);
        }
    }, [finish, stepIndex]);

    if (!active || !step) return null;

    const cardStyle: React.CSSProperties = targetRect
        ? (() => {
              const vw = window.innerWidth;
              const vh = window.innerHeight;
              const cardW = 320;
              const preferRight = targetRect.right + 16 + cardW < vw;
              const left = preferRight
                  ? targetRect.right + 16
                  : Math.max(16, Math.min(vw - cardW - 16, targetRect.left));
              const top = Math.max(16, Math.min(vh - 210, targetRect.top));
              return {
                  left: `${Math.round(left)}px`,
                  top: `${Math.round(top)}px`,
                  transform: "none",
              };
          })()
        : {};

    return (
        <div className="mx_SetkaOnboarding" role="dialog" aria-label="Знакомство с Сеткой">
            {targetRect && (
                <div
                    className="mx_SetkaOnboarding_spotlight"
                    style={{
                        left: `${Math.max(4, targetRect.left - 6)}px`,
                        top: `${Math.max(4, targetRect.top - 6)}px`,
                        width: `${targetRect.width + 12}px`,
                        height: `${targetRect.height + 12}px`,
                    }}
                />
            )}
            <div className="mx_SetkaOnboarding_card" style={cardStyle}>
                <div className="mx_SetkaOnboarding_top">
                    <span className="mx_SetkaOnboarding_emoji">{step.emoji}</span>
                    <span className="mx_SetkaOnboarding_counter">
                        {stepIndex + 1} / {TOUR_STEPS.length}
                    </span>
                </div>
                <h3 className="mx_SetkaOnboarding_title">{step.title}</h3>
                <p className="mx_SetkaOnboarding_desc">{step.description}</p>
                <div className="mx_SetkaOnboarding_actions">
                    <button type="button" className="mx_SetkaOnboarding_skip" onClick={finish}>
                        Пропустить
                    </button>
                    <button type="button" className="mx_SetkaOnboarding_next" onClick={next}>
                        {stepIndex + 1 >= TOUR_STEPS.length ? "Готово" : "Далее →"}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SetkaOnboardingTour;
