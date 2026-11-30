import { MessageSkeleton } from "@/app/components/message/message-skeleton";

const BODY_WIDTHS = ["617px", "411px", "822px", "514px", "685px", "343px"];

/** "Home / Carregando": seis Mensagens de esqueleto no fim da área, enquanto a tela decide. */
export default function AppLoadingScreen() {
  return (
    <div
      role="status"
      aria-label="Carregando"
      className="flex flex-1 flex-col justify-end overflow-hidden"
    >
      {BODY_WIDTHS.map((width) => (
        <MessageSkeleton key={width} bodyWidth={width} />
      ))}
    </div>
  );
}
