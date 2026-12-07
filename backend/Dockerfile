# Container image for the FLYNX API, used by Render (see render.yaml and docs/04-setup.md section 4.11).
# Build context is this backend/ folder.

# ---- build ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first so the package layer is cached between builds.
COPY Flynx.Api/Flynx.Api.csproj Flynx.Api/
RUN dotnet restore Flynx.Api/Flynx.Api.csproj

COPY Flynx.Api/ Flynx.Api/
RUN dotnet publish Flynx.Api/Flynx.Api.csproj -c Release -o /app/publish --no-restore

# ---- run ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=build /app/publish .

# Real settings come from environment variables set on the host, never from files in the image.
ENV ASPNETCORE_ENVIRONMENT=Production \
    ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080

USER $APP_UID
ENTRYPOINT ["dotnet", "Flynx.Api.dll"]
