export type Message = {
  id: string;
  created: number;
  author: string;
  staff: boolean;
  text: string;
  photo: boolean;
  closure?: {
    closedAt: number;
    closedBy: string;
    rating?: number;
    ratedAt?: number;
  };
  media?: "audio" | "video" | "image";
};

export type Thread = {
  messages: Message[];
  phone: string;
  customerPhone?: string;
};

export type Preview = {
  company: string;
  closed?: boolean;
  created: number;
  staff: boolean;
  preview: string;
};
