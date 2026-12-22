package com.expense.management.dto;

import com.expense.management.model.AppUser;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserSummaryDto {
    private Long id;
    private String name;
    private String email;

    @JsonProperty("isAuthorizedUser")
    private boolean isAuthorizedUser;

    private Boolean isAlreadyFriend;

    public static UserSummaryDto fromEntity(AppUser user) {
        if (user == null) return null;
        return new UserSummaryDto(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.isAuthorizedUser(),
                null
        );
    }

    public static UserSummaryDto fromEntity(AppUser user, boolean alreadyFriend) {
        if (user == null) return null;
        return new UserSummaryDto(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.isAuthorizedUser(),
                alreadyFriend
        );
    }
}
