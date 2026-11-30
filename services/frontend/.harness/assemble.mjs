import { readFile, writeFile } from 'node:fs/promises';

const fragment = await readFile('.harness/fragment.html', 'utf8');

const html = `<!doctype html>
<html lang="ru" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harness · Расписание · Онлайн-гимназия</title>
<link rel="stylesheet" href="app/styles/app.css">
<link rel="stylesheet" href="app/styles/grafite.css">
<link rel="stylesheet" href="app/styles/gf-schedule.css">
<style>
  /* Минимальная замена tailwind-preflight (в harness нет сборки): только
     обнуление полей и border-box — остальное задают app.css/grafite.css. */
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: var(--canvas); color: var(--text);
         font-family: var(--font-sans); }
  h1, h2, h3, h4, p { margin: 0; }
  a { color: inherit; }
  table { border-collapse: collapse; }
</style>
</head>
<body>
<div class="shell">
  <nav class="rail" aria-label="Разделы">
    <div class="rail-top"><a class="brand" href="#"><span class="brand-mark"></span><span class="brand-text">Онлайн-гимназия</span></a></div>
    <div class="rail-nav">
      <a class="rail-link" href="#"><span class="idx">01</span>Главная</a>
      <a class="rail-link is-on" href="#"><span class="idx">02</span>Расписание</a>
      <a class="rail-link" href="#"><span class="idx">03</span>Дневник</a>
      <a class="rail-link" href="#"><span class="idx">04</span>Домашние задания</a>
    </div>
  </nav>
  <main class="content">
    <div class="workspace-page schedule-page">
      <header class="page-header">
        <div>
          <h1>Моё расписание</h1>
          <p>Выберите день и откройте предмет, чтобы посмотреть урок и домашние задания.</p>
        </div>
      </header>
      ${fragment}
    </div>
    <footer class="content-footer">
      <span>Онлайн-гимназия — единый портал академического сопровождения</span>
      <span><a href="#">Уведомления</a> · <a href="#">Профиль</a></span>
    </footer>
  </main>
</div>
</body>
</html>
`;

await writeFile('.harness/schedule-harness.html', html);
console.log('written .harness/schedule-harness.html', html.length, 'bytes');
