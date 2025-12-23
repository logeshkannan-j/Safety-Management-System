package com.safety.safetysystem.repo;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.safety.safetysystem.model.Incidents;

import jakarta.transaction.Transactional;

public interface IncidentRepo extends JpaRepository<Incidents, Integer> {

    // Officer view → Show only his incidents
	List<Incidents> findByUploadedby(String uploadedby);

    // Update status (Approve / Reject)
    @Transactional
    @Modifying
    @Query("UPDATE Incidents i SET i.status = :status WHERE i.incidentid = :id")
    void updateStatus(@Param("status") String status, @Param("id") int id);
}
