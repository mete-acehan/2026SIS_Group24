import { AppHeader } from "@/components/dashboard/AppHeader";

type MeetupHeaderProps = {
  backHref?: string;
  flowStep?: 1 | 2 | 3;
};

export function MeetupHeader({ backHref = "/", flowStep }: MeetupHeaderProps) {
  return <AppHeader backHref={backHref} flowStep={flowStep} />;
}
