package com.ayosched.backend;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.ResponseEntity;
import java.util.Map;
import jakarta.servlet.http.HttpSession;
import java.util.Base64;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import java.util.Collections;
import java.io.IOException;
import java.util.List;
import java.security.GeneralSecurityException;

@RestController
@CrossOrigin(
    origins = {
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "https://ayosched.vercel.app"
    },
    allowCredentials = "true"
)
public class ACCOUNT {
    
    private final JdbcTemplate jdbcTemplate;
    public ACCOUNT (JdbcTemplate jdbcTemplate){
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/hello")
    public String hello() {
        return "Hello! AyoSched Backend is working!";
    }

    @PostMapping("/api/admin/login")
    public ResponseEntity<Map<String, String>> adminLogin(@RequestBody Map<String, String>credentials, HttpSession session) {
        String email = credentials.get("email");
        String password = credentials.get("password");

            if(email == null || password == null || email.isBlank() || password.isBlank()){
                return ResponseEntity.badRequest().body(Map.of("message", "Email and password are required."));
            }
        
            Integer adminresult = jdbcTemplate.queryForObject("SELECT COUNT (*) FROM admins " + "WHERE email =? AND password = crypt(?, password)", Integer.class, email, password);
            
            if(adminresult != null && adminresult > 0){
    Long adminId = jdbcTemplate.queryForObject(
        "SELECT id FROM admins WHERE email = ?",
        Long.class, email
    );

    String fullName = jdbcTemplate.queryForObject(
        "SELECT full_name FROM admins WHERE email = ?",
        String.class, email
    );

    String firstName = fullName.trim().split("\\s+")[0];

    session.setAttribute("adminId", adminId);

    return ResponseEntity.ok(Map.of(
        "message", "Admin login successfully!",
        "role", "admin",
        "adminId", adminId.toString(),
        "firstName", firstName,
        "fullName", fullName,
        "email", email
    ));
}

            Integer studentresult = jdbcTemplate.queryForObject("SELECT COUNT (*) FROM students " + "WHERE email =? AND password = crypt(?, password)", Integer.class, email, password);
            
            if(studentresult != null && studentresult > 0){
                Long studentId = jdbcTemplate.queryForObject("SELECT id FROM students WHERE email = ?", Long.class, email);
                String fullName = jdbcTemplate.queryForObject("SELECT full_name FROM students WHERE email =?", String.class, email);
                String firstName = fullName.trim().split("\\s+")[0];
                session.setAttribute("studentId", studentId);
                return ResponseEntity.ok(Map.of("message","Student login successfully!", "role", "student", "firstName", firstName, "fullName", fullName, "email", email, "studentId", studentId.toString()));
            }


        return ResponseEntity.status(401).body(Map.of("message", "Invalid email or password."));
    }

   @GetMapping("/api/student/session")
        public ResponseEntity<Map<String, String>> checkSession(HttpSession session) {
            Long studentId = (Long) session.getAttribute("studentId");
                if (studentId == null) {
                    return ResponseEntity.status(401)
                    .body(Map.of("message", "No active student session."));
                }
            return ResponseEntity.ok(
            Map.of("message", "Student session active!",
               "studentId", studentId.toString())
    );
    }
    
    @PutMapping("/api/student/profile")
public ResponseEntity<Map<String, String>> updateProfile(
        @RequestBody Map<String, String> data,
        HttpSession session) {

    Long studentId = (Long) session.getAttribute("studentId");

    if (studentId == null) {
        return ResponseEntity.status(401)
            .body(Map.of("message", "Please log in first."));
    }

    String fullName = data.get("fullName");
    String email = data.get("email");

    if (fullName == null || fullName.isBlank() ||
        email == null || email.isBlank()) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "All fields are required."));
    }

    if (!email.matches("^\\S+@\\S+\\.\\S+$")) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "Invalid email address."));
    }

    Integer existingEmail = jdbcTemplate.queryForObject(
        "SELECT COUNT(*) FROM students WHERE email = ? AND id <> ?",
        Integer.class, email, studentId
    );

    if (existingEmail != null && existingEmail > 0) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "Email is already being used."));
    }

    jdbcTemplate.update(
        "UPDATE students SET full_name = ?, email = ? WHERE id = ?",
        fullName.trim(), email.trim(), studentId
    );

    return ResponseEntity.ok(
        Map.of("message", "Profile updated successfully!")
    );
}

@PutMapping("/api/student/password")
public ResponseEntity<Map<String, String>> updatePassword(
        @RequestBody Map<String, String> data,
        HttpSession session) {

    Long studentId = (Long) session.getAttribute("studentId");

    if (studentId == null) {
        return ResponseEntity.status(401)
            .body(Map.of("message", "Please log in first."));
    }

    String currentPassword = data.get("currentPassword");
    String newPassword = data.get("newPassword");

    if (currentPassword == null || currentPassword.isBlank() ||
        newPassword == null || newPassword.isBlank()) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "Please fill in all password fields."));
    }

    if (newPassword.length() < 8) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "New password must be at least 8 characters."));
    }

    if (currentPassword.equals(newPassword)) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "New password must be different."));
    }

    Integer validPassword = jdbcTemplate.queryForObject(
        "SELECT COUNT(*) FROM students WHERE id = ? AND password = crypt(?, password)",
        Integer.class, studentId, currentPassword
    );

    if (validPassword == null || validPassword == 0) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "Current password is incorrect."));
    }

    jdbcTemplate.update(
        "UPDATE students SET password = crypt(?, gen_salt('bf')) WHERE id = ?",
        newPassword, studentId
    );

    return ResponseEntity.ok(
        Map.of("message", "Password updated successfully!")
    );
}

@PutMapping("/api/student/photo")
public ResponseEntity<Map<String, String>> updatePhoto(
        @RequestBody Map<String, String> data,
        HttpSession session) {

    Long studentId = (Long) session.getAttribute("studentId");

    if (studentId == null) {
        return ResponseEntity.status(401)
            .body(Map.of("message", "Please log in first."));
    }

    String photoData = data.get("photo");
    String photoType = data.get("photoType");
        if (!"image/jpeg".equals(photoType) &&
        !"image/png".equals(photoType) &&
        !"image/webp".equals(photoType) &&
        !"image/gif".equals(photoType)) {
        return ResponseEntity.badRequest()
        .body(Map.of("message", "Unsupported image format."));
}

    if (photoData == null || !photoData.startsWith("data:image/")) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "Invalid image."));
    }

    try {
        String[] parts = photoData.split(",", 2);
        byte[] imageBytes = Base64.getDecoder().decode(parts[1]);

        if (imageBytes.length > 2 * 1024 * 1024) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", "Image must be under 2 MB."));
        }

        jdbcTemplate.update(
            "UPDATE students SET profile_photo = ?, profile_photo_type = ? WHERE id = ?",
            imageBytes, photoType, studentId
        );

        return ResponseEntity.ok(
            Map.of("message", "Profile picture saved successfully!")
        );

    } catch (IllegalArgumentException e) {
        return ResponseEntity.badRequest()
            .body(Map.of("message", "Invalid image data."));
    }
}

@GetMapping("/api/student/photo")
public ResponseEntity<Map<String, String>> getPhoto(HttpSession session) {

    Long studentId = (Long) session.getAttribute("studentId");

    if (studentId == null) {
        return ResponseEntity.status(401)
            .body(Map.of("message", "Please log in first."));
    }

    byte[] photo = jdbcTemplate.queryForObject(
        "SELECT profile_photo FROM students WHERE id = ?",
        byte[].class,
        studentId
    );

    if (photo == null) {
        return ResponseEntity.ok(Map.of("photo", ""));
    }

    String photoType = jdbcTemplate.queryForObject("SELECT profile_photo_type FROM students WHERE id = ?",
        String.class,
        studentId
    );

    String encodedPhoto = "data:" + photoType + ";base64," + Base64.getEncoder().encodeToString(photo);
    return ResponseEntity.ok(Map.of("photo", encodedPhoto));
}


// ================= ADMIN PROFILE =================

@PutMapping("/api/admin/profile")
public ResponseEntity<Map<String, String>> updateAdminProfile(
        @RequestBody Map<String, String> data,
        HttpSession session) {

    Long adminId = (Long) session.getAttribute("adminId");

    if (adminId == null) {
        return ResponseEntity.status(401)
                .body(Map.of("message", "Please log in first."));
    }

    String fullName = data.get("fullName");
    String email = data.get("username");

    if (fullName == null || fullName.isBlank() ||
            email == null || email.isBlank()) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "All fields are required."));
    }

    Integer existingEmail = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM admins WHERE email = ? AND id <> ?",
            Integer.class, email.trim(), adminId
    );

    if (existingEmail != null && existingEmail > 0) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "Email is already being used."));
    }

    jdbcTemplate.update(
            "UPDATE admins SET full_name = ?, email = ? WHERE id = ?",
            fullName.trim(), email.trim(), adminId
    );

    return ResponseEntity.ok(
            Map.of("message", "Profile updated successfully!")
    );
}


// ================= ADMIN PASSWORD =================

@PutMapping("/api/admin/password")
public ResponseEntity<Map<String, String>> updateAdminPassword(
        @RequestBody Map<String, String> data,
        HttpSession session) {

    Long adminId = (Long) session.getAttribute("adminId");

    if (adminId == null) {
        return ResponseEntity.status(401)
                .body(Map.of("message", "Please log in first."));
    }

    String currentPassword = data.get("currentPassword");
    String newPassword = data.get("newPassword");

    if (currentPassword == null || currentPassword.isBlank() ||
            newPassword == null || newPassword.isBlank()) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "Please fill in all password fields."));
    }

    if (newPassword.length() < 8) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "New password must be at least 8 characters."));
    }

    Integer validPassword = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM admins WHERE id = ? AND password = crypt(?, password)",
            Integer.class, adminId, currentPassword
    );

    if (validPassword == null || validPassword == 0) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "Current password is incorrect."));
    }

    jdbcTemplate.update(
            "UPDATE admins SET password = crypt(?, gen_salt('bf')) WHERE id = ?",
            newPassword, adminId
    );

    return ResponseEntity.ok(
            Map.of("message", "Password updated successfully!")
    );
}


// ================= ADMIN PHOTO UPLOAD =================

@PutMapping("/api/admin/photo")
public ResponseEntity<Map<String, String>> updateAdminPhoto(
        @RequestBody Map<String, String> data,
        HttpSession session) {

    Long adminId = (Long) session.getAttribute("adminId");

    if (adminId == null) {
        return ResponseEntity.status(401)
                .body(Map.of("message", "Please log in first."));
    }

    String photoData = data.get("photo");
    String photoType = data.get("photoType");

    if (!"image/jpeg".equals(photoType) &&
            !"image/png".equals(photoType) &&
            !"image/webp".equals(photoType) &&
            !"image/gif".equals(photoType)) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "Unsupported image format."));
    }

    if (photoData == null || !photoData.startsWith("data:image/")) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "Invalid image."));
    }

    try {
        String[] parts = photoData.split(",", 2);
        byte[] imageBytes = Base64.getDecoder().decode(parts[1]);

        if (imageBytes.length > 2 * 1024 * 1024) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Image must be under 2 MB."));
        }

        jdbcTemplate.update(
                "UPDATE admins SET profile_photo = ?, profile_photo_type = ? WHERE id = ?",
                imageBytes, photoType, adminId
        );

        return ResponseEntity.ok(
                Map.of("message", "Profile picture saved successfully!")
        );

    } catch (IllegalArgumentException e) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "Invalid image data."));
    }
}


// ================= ADMIN PHOTO RETRIEVAL =================

@GetMapping("/api/admin/photo")
public ResponseEntity<Map<String, String>> getAdminPhoto(HttpSession session) {

    Long adminId = (Long) session.getAttribute("adminId");

    if (adminId == null) {
        return ResponseEntity.status(401)
                .body(Map.of("message", "Please log in first."));
    }

    byte[] photo = jdbcTemplate.queryForObject(
            "SELECT profile_photo FROM admins WHERE id = ?",
            byte[].class, adminId
    );

    if (photo == null) {
        return ResponseEntity.ok(Map.of("photo", ""));
    }

    String photoType = jdbcTemplate.queryForObject(
            "SELECT profile_photo_type FROM admins WHERE id = ?",
            String.class, adminId
    );

    String encodedPhoto = "data:" + photoType + ";base64,"
            + Base64.getEncoder().encodeToString(photo);

    return ResponseEntity.ok(Map.of("photo", encodedPhoto));
}

// ================= GOOGLE STUDENT LOGIN =================

@PostMapping("/api/student/google-login")
public ResponseEntity<Map<String, String>> googleLogin(
        @RequestBody Map<String, String> data,
        HttpSession session) {

    String credential = data.get("credential");

    if (credential == null || credential.isBlank()) {
        return ResponseEntity.badRequest()
                .body(Map.of("message", "Google credential is required."));
    }

    try {
        String clientId =
            "134969794620-49jq96si990llq5daujbendcq9ms3o36.apps.googleusercontent.com";

        GoogleIdTokenVerifier verifier =
            new GoogleIdTokenVerifier.Builder(
                new NetHttpTransport(),
                GsonFactory.getDefaultInstance()
            )
            .setAudience(Collections.singletonList(clientId))
            .build();

        GoogleIdToken idToken = verifier.verify(credential);

        if (idToken == null) {
            return ResponseEntity.status(401)
                    .body(Map.of("message", "Invalid Google credential."));
        }

        GoogleIdToken.Payload payload = idToken.getPayload();

        String email = payload.getEmail();
        String fullName = (String) payload.get("name");

        if (!Boolean.TRUE.equals(payload.getEmailVerified())
                || email == null || email.isBlank()) {
            return ResponseEntity.status(401)
                    .body(Map.of("message", "Google email is not verified."));
        }

        if (fullName == null || fullName.isBlank()) {
            fullName = email.split("@")[0];
        }

        Integer adminCount = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM admins WHERE LOWER(email) = LOWER(?)",
            Integer.class, email
        );

        if (adminCount != null && adminCount > 0) {
            return ResponseEntity.status(403)
                    .body(Map.of("message", "Please use admin password login."));
        }

        List<Map<String, Object>> students = jdbcTemplate.queryForList(
            "SELECT id, full_name FROM students WHERE LOWER(email) = LOWER(?)",
            email
        );

        Long studentId;

        if (!students.isEmpty()) {

            studentId = ((Number) students.get(0).get("id")).longValue();
            fullName = (String) students.get(0).get("full_name");

        } else {

            studentId = jdbcTemplate.queryForObject(
                "INSERT INTO students (full_name, email, password) " +
                "VALUES (?, ?, NULL) RETURNING id",
                Long.class, fullName, email
            );
        }

        String firstName = fullName.trim().split("\\s+")[0];

        session.setAttribute("studentId", studentId);

        return ResponseEntity.ok(Map.of(
            "message", "Google login successful!",
            "role", "student",
            "studentId", studentId.toString(),
            "fullName", fullName,
            "firstName", firstName,
            "email", email
        ));

    } catch (GeneralSecurityException | IOException e) {

        return ResponseEntity.status(401)
                .body(Map.of("message", "Google verification failed."));

    } catch (Exception e) {

        e.printStackTrace();

        return ResponseEntity.internalServerError()
                .body(Map.of("message", "Google login failed."));
    }
}

}
