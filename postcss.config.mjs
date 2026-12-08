// Все размеры в CSS пишем в «пикселях макета» Figma (1194×834).
// pxtorem превращает их в rem, а 1rem = масштаб холста (см. globals.css),
// поэтому вёрстка пропорционально ужимается/растягивается под экран.
// Чтобы px не конвертировался (например, хайрлайн-бордер), пишите PX заглавными.
const config = {
  plugins: {
    "postcss-pxtorem": {
      rootValue: 1,
      unitPrecision: 4,
      propList: ["*"],
      selectorBlackList: [/^html$/],
      mediaQuery: false,
      minPixelValue: 0,
    },
  },
};

export default config;
