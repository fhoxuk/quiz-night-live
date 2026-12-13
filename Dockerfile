# Quiz Night Live web relay (online play). Not used by the Android TV app.
# Build: docker build -t quiznight .      Run: docker run -p 8080:8080 quiznight
FROM eclipse-temurin:17-jdk-alpine AS build
WORKDIR /src
COPY server/RelayServer.java .
RUN javac -d /out RelayServer.java

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /out /app/classes
COPY web /app/web
ENV PORT=8080
EXPOSE 8080
CMD ["java", "-Xmx128m", "-cp", "/app/classes", "RelayServer", "/app/web"]
