"""Проверяет границы слоёв без импорта сервисов и установки их зависимостей."""

import ast
from importlib.util import resolve_name
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTERNAL = {
    "aiokafka",
    "asyncpg",
    "celery",
    "dishka",
    "django",
    "fastapi",
    "httpx",
    "minio",
    "psycopg",
    "redis",
    "sqlalchemy",
    "starlette",
}


def imports(source: Path, package: str):
    tree = ast.parse(source.read_text(encoding="utf-8"), filename=str(source))
    for node in ast.walk(tree):  # Включает локальные импорты внутри обработчиков.
        if isinstance(node, ast.Import):
            for name in node.names:
                yield node.lineno, name.name
        elif isinstance(node, ast.ImportFrom):
            module = resolve_name("." * node.level + (node.module or ""), package)
            for name in node.names:
                yield node.lineno, f"{module}.{name.name}"


def violations(source: Path, service: Path):
    path = source.relative_to(service.parent)
    layer = path.parts[1]
    allowed = {"domain"} if layer == "domain" else {"domain", "application"}
    for line, module in imports(source, ".".join(path.parent.parts)):
        root, _, rest = module.partition(".")
        if root in EXTERNAL or (
            root.endswith("_service")
            and (root != service.name or rest.split(".")[0] not in allowed)
        ):
            yield f"{source.relative_to(ROOT)}:{line}: {layer} -> {module}"


def main() -> None:
    errors = []
    count = 0
    for service in sorted(ROOT.glob("services/*/src/*_service")):
        for layer in ("application", "domain"):
            for source in sorted((service / layer).rglob("*.py")):
                count += 1
                errors.extend(violations(source, service))
    if not count:
        raise SystemExit("Не найдены пакеты для проверки архитектуры")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Проверены импорты домена и прикладного слоя: {count} файлов")


if __name__ == "__main__":
    main()
