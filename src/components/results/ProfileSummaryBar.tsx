import { ArrowLeft, Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { OpportunityType, UserProfileData } from '../../types/portal';
import { FORM_CONFIG_BY_TYPE } from '../../utils/profileFormConfig';
import { Button } from '../ui/button';

interface ProfileSummaryBarProps {
  opportunityType: OpportunityType;
  profileData: UserProfileData;
  onBackToProfile: () => void;
  onEditProfile: () => void;
}

export default function ProfileSummaryBar({
  opportunityType,
  profileData,
  onBackToProfile,
  onEditProfile,
}: ProfileSummaryBarProps) {
  const { t } = useTranslation();
  const config = FORM_CONFIG_BY_TYPE[opportunityType];

  const summaryItems: Array<{ label: string; value: string }> = [
    { label: 'State / UT', value: profileData.state },
    { label: 'District', value: profileData.district },
    { label: 'Age', value: profileData.age },
    { label: 'Occupation', value: profileData.occupation },
    {
      label: 'Farmer Status',
      value:
        profileData.farmerStatus === 'Yes'
          ? 'Yes (Farmer)'
          : profileData.farmerStatus,
    },
    { label: 'Qualification', value: profileData.highestQualification },
    { label: 'Academic Year', value: profileData.academicYear },
    { label: 'Branch / Course', value: profileData.branchOrStream },
    { label: 'CGPA / %', value: profileData.cgpaOrPercentage },
    { label: 'Category', value: profileData.socialCategory },
    { label: 'Family Income', value: profileData.annualFamilyIncome },
    { label: 'Experience', value: profileData.experience },
    {
      label: 'Skills',
      value:
        profileData.skills.length > 0 ? profileData.skills.join(', ') : '',
    },
    {
      label: 'Interests',
      value:
        profileData.interests.length > 0
          ? profileData.interests.join(', ')
          : '',
    },
    { label: 'Preferred Location', value: profileData.preferredLocation },
    { label: 'Preferred Mode', value: profileData.preferredMode },
  ].filter((item) => item.value.trim().length > 0);

  return (
    <section
      aria-label="Submitted profile summary"
      className="rounded-[22px] border border-[#E5DEC9] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(18,59,42,0.14)] sm:p-6 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
    >
      <div className="flex flex-col gap-4 border-b border-[#E5DEC9] pb-5 sm:flex-row sm:items-start sm:justify-between dark:border-[#75B9B3]/20">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#123B2A]">
            {t('results.selectedTrackBadge', { track: config.label })}
          </span>
          <h1 className="headline-balance font-display mt-2.5 text-2xl font-extrabold tracking-tight text-[#123B2A] sm:text-3xl dark:text-white">
            {t('results.heading')}
          </h1>
          <p className="mt-1.5 text-sm text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
            {t('results.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBackToProfile}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('results.backToProfile')}</span>
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onEditProfile}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('results.editProfile')}</span>
          </Button>
        </div>
      </div>

      {summaryItems.length > 0 ? (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
          {summaryItems.map((item) => (
            <div key={item.label}>
              <dt className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                {item.label}
              </dt>
              <dd className="mt-0.5 truncate text-xs font-bold text-[#123B2A] sm:text-sm dark:text-white">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-4 text-xs text-[#355E4B] dark:text-[#75B9B3]/80">
          No profile attributes entered yet. Click Edit Profile to refine your
          criteria.
        </p>
      )}
    </section>
  );
}
