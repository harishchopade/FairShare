# Stage 1: Build the Spring Boot JAR
# Uses official Maven + Temurin JDK 17 to avoid Windows CRLF/permission issues with mvnw
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app

# Cache Maven dependencies first
COPY pom.xml .
RUN mvn -B dependency:go-offline

# Copy source code and package the application
COPY src ./src
RUN mvn -B clean package -DskipTests

# Stage 2: Lightweight runtime image
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# Run as non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=build /app/target/*.jar app.jar
RUN chown appuser:appgroup app.jar

USER appuser

# Render injects the PORT environment variable (defaults to 8080 locally)
ENV PORT=8080
EXPOSE 8080

# Use container-aware memory limits and bind to Render's $PORT
ENTRYPOINT ["sh", "-c", "java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT} -jar app.jar"]
