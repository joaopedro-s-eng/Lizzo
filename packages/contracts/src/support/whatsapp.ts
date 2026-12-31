type Contact = {
  contact: string;
  created: number;
  author: string;
  body: string;
};

export type Box = {
  now: number;
  appId?: string;
  configId?: string;
  ready: boolean;
  contacts: Contact[];
  messages: (Contact & { id: string; direction: string })[];
};
