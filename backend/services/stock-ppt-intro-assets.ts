export type StockPptIntroAssets = {
  brandPages: string[];
  categoryPages: Record<string, string>;
  outroPage: string | null;
};

export const STOCK_PPT_INTRO_ASSETS: Record<string, StockPptIntroAssets> = {
  JJ: {
    brandPages: [],
    categoryPages: {},
    outroPage: null
  },
  Pepe: {
    brandPages: [],
    categoryPages: {},
    outroPage: null
  },
  Turtle: {
    brandPages: [
      "/stock-ppt-intros/Turtle/brand/01.jpg",
      "/stock-ppt-intros/Turtle/brand/02.jpg",
      "/stock-ppt-intros/Turtle/brand/03.jpg"
    ],
    categoryPages: {
      round_neck: "/stock-ppt-intros/Turtle/categories/round_neck.jpg",
      polo: "/stock-ppt-intros/Turtle/categories/polo.jpg",
      jacket: "/stock-ppt-intros/Turtle/categories/jacket.jpg",
      shirt: "/stock-ppt-intros/Turtle/categories/shirt.jpg"
    },
    outroPage: "/stock-ppt-intros/Turtle/outro/outro.jpg"
  }
};
