package com.cherzhen.personalbudgettracker.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;

import java.util.List;
import java.util.Map;

/**
 * Sends prompts to the Mistral AI chat completions API and returns the raw text response.
 */
@Component
public class MistralClient {

    private final WebClient webClient;
    private final String model;
    private final String apiKey;

    public MistralClient(
            @Value("${mistral.api.key:}") String apiKey,
            @Value("${mistral.model:mistral-small-latest}") String model,
            @Value("${mistral.base-url:https://api.mistral.ai/v1}") String baseUrl) {
        this.apiKey = apiKey;
        this.model = model;
        this.webClient = WebClient.builder()
                .baseUrl(baseUrl)
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                .build();
    }

    /**
     * Sends a user prompt to Mistral and returns the assistant's text response.
     */
    public String chat(String userPrompt) {
        Map<String, Object> requestBody = Map.of(
                "model", model,
                "messages", List.of(
                        Map.of("role", "user", "content", userPrompt)
                ),
                "temperature", 0.1,  // low temperature = more deterministic output
                "max_tokens", 4096
        );

        Map<String, Object> response = webClient.post()
                .uri("/chat/completions")
                .bodyValue(requestBody)
                .retrieve()
                .bodyToMono(Map.class)
                .block();

        if (response == null) {
            throw new RuntimeException("Empty response from Mistral API");
        }

        // Mistral response structure: { choices: [{ message: { content: "..." } }] }
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> choices = (List<Map<String, Object>>) response.get("choices");
        if (choices == null || choices.isEmpty()) {
            throw new RuntimeException("No choices in Mistral response");
        }

        @SuppressWarnings("unchecked")
        Map<String, Object> message = (Map<String, Object>) choices.get(0).get("message");
        if (message == null) {
            throw new RuntimeException("No message in Mistral response");
        }

        return (String) message.get("content");
    }

    /**
     * Checks if the API key is configured.
     */
    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }
}
