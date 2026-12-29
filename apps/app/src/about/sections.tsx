import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { GitHubLogo, WebsiteLogo } from "@/about/brand-logos";
import {
  APP_NAME,
  COPYRIGHT_YEAR,
  HOW_IT_WORKS_STEPS,
  KNOW_MORE_LINKS,
  PRIVACY_PROMISES,
  SARVAM_HOST,
  SARVAM_MODELS,
  SARVAM_URL,
  TEAM_MEMBERS,
  openExternalUrl,
} from "@/about/data";
import type { TeamMember } from "@/about/data";
import { TeamCatAvatar } from "@/about/team-avatars";
import { getAppVersionLabel } from "@/about/version";
import type { ColorName } from "@/colors";
import { CARD, TYPE } from "@/design";
import { CURRENCIES } from "@/me";
import { SectionTitle } from "@/section-title";
import { COINS, Icon } from "@/ui";
import type { IconName } from "@/ui";

export function GroupedCard({ children }: { children: ReactNode }) {
  return <View className={`overflow-hidden ${CARD}`}>{children}</View>;
}

/** Bare icon slot matching Profile's minimal rows. */
export function RowIcon({ icon, color }: { icon: IconName; color: ColorName }) {
  return (
    <View className="w-8 items-center justify-center">
      <Icon name={icon} color={color} size={22} />
    </View>
  );
}

export function AboutRow({
  first = false,
  leading,
  title,
  note,
  right,
  onPress,
}: {
  first?: boolean;
  leading: ReactNode;
  title: string;
  note?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const rowContent = (
    <>
      {leading}
      <View className="flex-1 gap-0.5">
        <Text className={`text-ink ${TYPE.title}`}>{title}</Text>
        {typeof note === "string" ? <Text className={`text-ink-soft ${TYPE.note}`}>{note}</Text> : note}
      </View>
      {right}
    </>
  );
  const rowClassName = `min-h-[60px] flex-row items-center gap-3 px-4 py-3 ${
    first ? "" : "border-t border-line"
  }`;

  return onPress ? (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={title}
      onPress={onPress}
      className={`${rowClassName} active:opacity-70`}
    >
      {rowContent}
    </Pressable>
  ) : (
    <View className={rowClassName}>{rowContent}</View>
  );
}

/** Clean, understated header — no fake pill badges. */
export function AppIdentity() {
  const { t } = useTranslation();
  return (
    <View className="items-center gap-1 pt-1">
      <Text accessibilityRole="header" className={`text-ink ${TYPE.headlineLarge}`}>
        {APP_NAME}
      </Text>
      <Text className={`text-center text-ink-soft ${TYPE.body}`}>{t("about.tagline")}</Text>
    </View>
  );
}

/** Locked, earn, spend — the whole Dopify loop in three clean rows. */
export function HowItWorksSection() {
  const { t } = useTranslation();

  return (
    <View className="gap-3">
      <SectionTitle title={t("about.loopTitle")} />
      <GroupedCard>
        {HOW_IT_WORKS_STEPS.map((step, index) => (
          <AboutRow
            key={step.titleKey}
            first={index === 0}
            leading={<RowIcon icon={step.icon} color={step.color} />}
            title={t(step.titleKey)}
            note={
              <View className="gap-1.5">
                <Text className={`text-ink-soft ${TYPE.note}`}>{t(step.noteKey)}</Text>
                {step.titleKey === "about.stepEarn" ? (
                  <View className="flex-row flex-wrap gap-1.5">
                    {CURRENCIES.map((currency) => {
                      const coin = COINS[currency];
                      return (
                        <View
                          key={currency}
                          className={`flex-row items-center gap-1 rounded-full px-2 py-0.5 ${coin.soft}`}
                        >
                          <Icon name={coin.icon} size={12} color={coin.color} />
                          <Text className={`${coin.text} ${TYPE.label}`}>{t(`coins.${currency}`)}</Text>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            }
          />
        ))}
      </GroupedCard>
    </View>
  );
}

/** Clean full-width promise card matching Profile's minimal typography with distinct semantic icon colors. */
export function PrivacyPromiseSection() {
  const { t } = useTranslation();

  return (
    <View className="gap-3">
      <SectionTitle title={t("about.promise")} />
      <GroupedCard>
        {PRIVACY_PROMISES.map((item, index) => (
          <AboutRow
            key={item.titleKey}
            first={index === 0}
            leading={<RowIcon icon={item.icon} color={item.color} />}
            title={t(item.titleKey)}
            note={t(item.noteKey)}
          />
        ))}
      </GroupedCard>
    </View>
  );
}

/** Sarvam AI models powering reading, translation, quizzes, voice to-dos, and photo verification. */
export function SarvamSection() {
  const { t } = useTranslation();

  return (
    <View className="gap-3">
      <SectionTitle title={t("about.sarvam")}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={SARVAM_HOST}
          hitSlop={10}
          onPress={() => void openExternalUrl(SARVAM_URL)}
          className="flex-row items-center gap-1 py-1 active:opacity-70"
        >
          <Text className={`text-mind ${TYPE.label}`}>{SARVAM_HOST}</Text>
          <Icon name="arrow-up-right" size={14} color="mind" />
        </Pressable>
      </SectionTitle>
      <GroupedCard>
        {SARVAM_MODELS.map((model, index) => (
          <AboutRow
            key={model.name}
            first={index === 0}
            leading={<RowIcon icon={model.icon} color={model.color} />}
            title={model.name}
            note={t(model.key)}
          />
        ))}
      </GroupedCard>
    </View>
  );
}

/** Makers list with unique, funny interactive cat avatars. */
export function TeamSection({ onSelectMember }: { onSelectMember: (member: TeamMember) => void }) {
  const { t } = useTranslation();

  return (
    <View className="gap-3">
      <SectionTitle title={t("about.team")} />
      <GroupedCard>
        {TEAM_MEMBERS.map((member, index) => (
          <View
            key={member.handle}
            className={`min-h-[60px] flex-row items-center gap-2 py-2 pl-3 pr-4 ${
              index === 0 ? "" : "border-t border-line"
            }`}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("about.openAvatar", { name: member.name })}
              onPress={() => onSelectMember(member)}
              className="h-12 w-12 items-center justify-center rounded-full active:scale-95 active:opacity-85"
            >
              <TeamCatAvatar variant={member.variant} soft={member.soft} />
            </Pressable>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={member.name}
              onPress={() => void openExternalUrl(`https://github.com/${member.handle.slice(1)}`)}
              className="min-h-[48px] flex-1 flex-row items-center gap-3 active:opacity-70"
            >
              <View className="flex-1 gap-0.5">
                <Text className={`text-ink ${TYPE.title}`}>{member.name}</Text>
                <Text className={`text-ink-soft ${TYPE.note}`}>{member.handle}</Text>
              </View>
              <Icon name="arrow-up-right" size={18} color="ink-soft" />
            </Pressable>
          </View>
        ))}
      </GroupedCard>
    </View>
  );
}

/** Project links (GitHub repository and official Dopify website). */
export function KnowMoreSection() {
  const { t } = useTranslation();

  return (
    <View className="gap-3">
      <SectionTitle title={t("about.knowMore")} />
      <GroupedCard>
        {KNOW_MORE_LINKS.map((link, index) => (
          <AboutRow
            key={link.url}
            first={index === 0}
            leading={link.kind === "github" ? <GitHubLogo /> : <WebsiteLogo />}
            title={t(link.titleKey)}
            note={link.note}
            right={<Icon name="arrow-up-right" size={18} color="ink-soft" />}
            onPress={() => void openExternalUrl(link.url)}
          />
        ))}
      </GroupedCard>
    </View>
  );
}

/** Quiet footer with live installed app version, build/OTA metadata, and copyright. */
export function AboutFooter() {
  const { t } = useTranslation();
  const versionLabel = getAppVersionLabel();
  const copyright = t("about.allRights", { year: COPYRIGHT_YEAR });

  return (
    <View className="-mt-2 items-center gap-0.5">
      <Text className={`text-center text-ink-soft opacity-80 ${TYPE.label}`}>{t("about.madeIn")}</Text>
      <Text className={`text-center text-ink-soft opacity-60 ${TYPE.label}`}>
        {versionLabel ? `${APP_NAME} ${versionLabel} · ${copyright}` : copyright}
      </Text>
    </View>
  );
}
