package com.safety.safetysystem.repo;

import org.springframework.data.jpa.repository.JpaRepository;

import com.safety.safetysystem.model.Checklist;

public interface ChecklistRepo extends JpaRepository<Checklist, Integer>{
	

}
